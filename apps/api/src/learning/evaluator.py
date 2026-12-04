import json
import sqlite3
import sys


def run(query, data):
    if not isinstance(query, str) or len(query) > 6000 or not query.lstrip().upper().startswith('SELECT'):
        raise ValueError('Use one SELECT query (up to 6,000 characters).')
    db = sqlite3.connect(':memory:')
    try:
        db.executescript('CREATE TABLE customers(id INTEGER PRIMARY KEY,name TEXT,city TEXT); CREATE TABLE orders(id INTEGER PRIMARY KEY,customer_id INTEGER,amount INTEGER);')
        db.executemany('INSERT INTO customers VALUES(?,?,?)', data['customers'])
        db.executemany('INSERT INTO orders VALUES(?,?,?)', data['orders'])
        db.commit()
        for category, limit in [(sqlite3.SQLITE_LIMIT_LENGTH,100000),(sqlite3.SQLITE_LIMIT_SQL_LENGTH,6000),(sqlite3.SQLITE_LIMIT_COLUMN,30),(sqlite3.SQLITE_LIMIT_EXPR_DEPTH,60),(sqlite3.SQLITE_LIMIT_COMPOUND_SELECT,4),(sqlite3.SQLITE_LIMIT_VDBE_OP,50000)]:
            db.setlimit(category, limit)
        db.enable_load_extension(False)
        def authorize(action, arg1, arg2, schema, trigger):
            if action == sqlite3.SQLITE_SELECT:
                return sqlite3.SQLITE_OK
            if action == sqlite3.SQLITE_READ and arg1 in ('customers','orders') and (schema == 'main' or (schema is None and arg2 == '')):
                return sqlite3.SQLITE_OK
            return sqlite3.SQLITE_DENY
        db.set_authorizer(authorize)
        budget = 0
        def progress():
            nonlocal budget
            budget += 1000
            return int(budget > 200000)
        db.set_progress_handler(progress,1000)
        cursor = db.execute(query)
        rows = cursor.fetchmany(501)
        if len(rows) > 500:
            raise ValueError('Result too large for this small pilot.')
        return {'columns':[c[0] for c in cursor.description], 'rows': rows}
    finally:
        db.close()


try:
    request = json.loads(sys.stdin.read(100000))
    results = []
    for fixture in request['fixtures']:
        actual = run(request['query'], fixture)
        expected = run(request['reference'], fixture)
        normalize = lambda rows: sorted(json.dumps(row,ensure_ascii=True) for row in rows)
        results.append({'passed': len(actual['columns']) == len(expected['columns']) and normalize(actual['rows']) == normalize(expected['rows'])})
    print(json.dumps({'ok':True,'checks':results,'passed':all(r['passed'] for r in results),'preview':run(request['query'],request['fixtures'][0])}))
except (ValueError, sqlite3.Error, KeyError, TypeError) as exc:
    print(json.dumps({'ok':False,'error':str(exc)[:250]}))
