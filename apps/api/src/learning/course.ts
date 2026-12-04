// Original HailMary SQL foundation. References remain server-side.
export const course = {
  "version": "sql-pilot-1.0.0",
  "fixtures": [
    {
      "customers": [
        [
          1,
          "Asha",
          "Bengaluru"
        ],
        [
          2,
          "Kabir",
          "Mysuru"
        ],
        [
          3,
          "Meera",
          "Bengaluru"
        ],
        [
          4,
          "Dev",
          "Hubballi"
        ]
      ],
      "orders": [
        [
          101,
          1,
          800
        ],
        [
          102,
          1,
          1200
        ],
        [
          103,
          2,
          300
        ]
      ]
    },
    {
      "customers": [
        [
          11,
          "Nila",
          "Mysuru"
        ],
        [
          12,
          "Nila",
          "Bengaluru"
        ],
        [
          13,
          "Om",
          "Bengaluru"
        ],
        [
          14,
          "Zoya",
          "Mysuru"
        ]
      ],
      "orders": [
        [
          201,
          12,
          0
        ],
        [
          202,
          14,
          400
        ],
        [
          203,
          12,
          1500
        ]
      ]
    },
    {
      "customers": [
        [
          21,
          "Ira",
          "Bengaluru"
        ],
        [
          22,
          "Ravi",
          "Mysuru"
        ]
      ],
      "orders": []
    }
  ],
  "lessons": [
    {
      "id": "select",
      "objective": "Retrieve and filter named columns from one table.",
      "title": "1. Read a table and select the right rows",
      "estimate": "20–35 minutes, provisional",
      "prerequisites": "No SQL experience required. A table contains rows (records) and named columns (fields). Each customer has a unique id.",
      "teach": [
        "SELECT names the columns you want to return. FROM names the table. WHERE keeps rows for which a condition is true. Text values use single quotes. A semicolon may end one statement.",
        "For example, SELECT name FROM customers WHERE city = 'Mysuru'; returns customer names from Mysuru. Column names are not quoted as text. SQL keywords are case-insensitive.",
        "An id identifies one record. Two customers may have the same name. Select exactly the requested columns in the requested order. Row order is unspecified unless ORDER BY is used; our checks compare rows without requiring an order.",
        "This pilot runs the common SELECT/JOIN subset in SQLite. Microsoft references teach T-SQL; TOP, dialect-specific functions and SQL Server tooling are outside this pilot."
      ],
      "example": {
        "problem": "List the id and name of customers living in Hubballi in the displayed sample.",
        "sql": "SELECT id, name FROM customers WHERE city = 'Hubballi';",
        "trace": [
          "Start with all four customer rows.",
          "Check the city of each row: only Dev matches.",
          "Return only id and name: [4, Dev]."
        ],
        "verify": "Check the matching row and confirm two output columns. If no city matches, zero rows is correct.",
        "mistakes": "SELECT city returns the wrong column. Omitting WHERE includes other cities. Never assume one customer per city.",
        "tradeoff": "Selecting explicit columns keeps the result contract clear; SELECT * changes when the table schema changes."
      },
      "guided": {
        "prompt": "Return names of customers from Mysuru. Complete the pattern: SELECT <column> FROM customers WHERE <column> = <text value>.",
        "scaffold": "SELECT ___ FROM customers WHERE ___ = 'Mysuru';",
        "reference": "SELECT name FROM customers WHERE city = 'Mysuru';"
      },
      "task": {
        "id": "filter",
        "title": "Independent query: Bengaluru customers",
        "problem": "Return id and name, in that column order, for every customer whose city is 'Bengaluru'. Do not hardcode customer IDs or names. It must work on different customer data.",
        "reference": "SELECT id, name FROM customers WHERE city = 'Bengaluru';",
        "hints": [
          "Identify the table and the two output columns before writing the condition.",
          "Filter the city column by the required text, not by customer IDs."
        ],
        "rubric": [
          "Returns exactly id and name.",
          "Filters by the city requirement and works on changed records.",
          "Explains how the WHERE condition selects rows and an empty-result case."
        ]
      }
    },
    {
      "id": "inner",
      "objective": "Join related rows on identifiers without losing one-to-many matches.",
      "title": "2. Connect customers and orders",
      "estimate": "25–40 minutes, provisional",
      "prerequisites": "SELECT, FROM and WHERE from lesson 1. orders.customer_id points to customers.id. A customer may have zero, one or many orders.",
      "teach": [
        "INNER JOIN combines pairs of rows satisfying ON. It keeps matching pairs only. One customer with two orders produces two result rows; that is expected, not an accidental duplicate.",
        "Use table aliases such as c for customers and o for orders. c.id identifies a customer; o.id identifies an order. The relationship is c.id = o.customer_id, not c.id = o.id.",
        "Select columns from either table using alias.column. An inner join excludes a customer with no matching order. Output can contain repeated customer names because names are not unique identifiers."
      ],
      "example": {
        "problem": "Return customer id and order amount for orders greater than 900 in the sample.",
        "sql": "SELECT c.id, o.amount FROM customers AS c INNER JOIN orders AS o ON c.id = o.customer_id WHERE o.amount > 900;",
        "trace": [
          "Customer 1 matches orders 101 and 102.",
          "Customer 2 matches order 103; customers 3 and 4 match none.",
          "Apply amount > 900: only order 102 remains.",
          "Return [1, 1200]."
        ],
        "verify": "Match on customer_id first; verify that each surviving order meets the amount filter.",
        "mistakes": "Joining c.id to o.id compares unrelated IDs. DISTINCT can conceal a wrong result or remove legitimate rows.",
        "tradeoff": "INNER JOIN is appropriate when only existing matches are needed; it cannot report customers who have no orders."
      },
      "guided": {
        "prompt": "Return customer names and order amounts for all matching customer/order pairs. Fill the relationship between the two tables.",
        "scaffold": "SELECT c.name, o.amount FROM customers AS c INNER JOIN orders AS o ON ___ = ___;",
        "reference": "SELECT c.name, o.amount FROM customers AS c INNER JOIN orders AS o ON c.id = o.customer_id;"
      },
      "task": {
        "id": "match",
        "title": "Independent query: who placed each order?",
        "problem": "Return customer name and order id, in that column order, for every matching customer/order pair. Include every order even when the same customer has several. Do not hardcode rows.",
        "reference": "SELECT c.name, o.id FROM customers AS c INNER JOIN orders AS o ON c.id = o.customer_id;",
        "hints": [
          "The output needs one column from each table. Start by identifying the relationship.",
          "customers.id matches orders.customer_id. Each matching order should produce one row."
        ],
        "rubric": [
          "Returns name and order id in the requested order.",
          "Preserves multiple orders per customer; works with repeated names and no orders.",
          "Explains the join key and why customers without orders are absent."
        ]
      }
    },
    {
      "id": "left",
      "objective": "Preserve unmatched customers and identify missing relationships using NULL.",
      "title": "3. Find the customers missing from the order list",
      "estimate": "30–45 minutes, provisional",
      "prerequisites": "Inner joins and qualified columns from lesson 2. NULL means a missing/unknown value; it is not zero or an empty string.",
      "teach": [
        "LEFT JOIN keeps every row from the left table. If the ON relationship finds no right-hand row, the right-hand columns are NULL. Matched customers still produce one row per matching order.",
        "To find customers without orders, preserve customers on the left, join on the relationship, then filter for a missing right-side identifier: WHERE o.id IS NULL. Use IS NULL, not = NULL.",
        "Test a right-hand column known to be non-null when a match exists, such as the order primary key. amount = 0 is a legitimate order; a zero amount does not mean no order. WHERE conditions on right-side values can remove unmatched rows and unintentionally undo the purpose of LEFT JOIN.",
        "AND requires both conditions to be true. The ON relationship may include a condition such as c.id = o.customer_id AND o.amount > 900. Then only sufficiently large orders match, while all left-hand customers are still preserved. In our sample, customer 1 matches order 102; the other customers have NULL order columns for this qualified relationship. You can then use a WHERE missingness check to find customers without any qualifying match."
      ],
      "example": {
        "problem": "Show customer id and order id for all customers, including those without orders.",
        "sql": "SELECT c.id, o.id FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id;",
        "trace": [
          "Customer 1 produces [1,101] and [1,102].",
          "Customer 2 produces [2,103].",
          "Customers 3 and 4 have no matches: [3,NULL] and [4,NULL]."
        ],
        "verify": "Every customer appears at least once; matching order rows remain intact.",
        "mistakes": "INNER JOIN removes unmatched customers. = NULL does not test missingness. A customer with zero-value order is still matched.",
        "tradeoff": "LEFT JOIN makes missing relationships visible, but produces more rows than the customer count when customers have multiple orders."
      },
      "guided": {
        "prompt": "Return names of customers without orders. The join is supplied; complete the missingness check.",
        "scaffold": "SELECT c.name FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id WHERE ___ IS NULL;",
        "reference": "SELECT c.name FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id WHERE o.id IS NULL;"
      },
      "task": {
        "id": "missing",
        "title": "Independent query: customers without orders",
        "problem": "Return customer id and customer name, in that order, for customers with no orders. A zero-value order counts as an order. Your query must work when nobody or everybody has an order.",
        "reference": "SELECT c.id, c.name FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id WHERE o.id IS NULL;",
        "hints": [
          "You must preserve customers even when the other table has no match.",
          "After joining, inspect the order identifier for missingness. A zero amount is not missingness."
        ],
        "rubric": [
          "Returns customer id and name for unmatched customers only.",
          "Uses the relationship correctly and handles zero-value orders and empty orders.",
          "Explains preservation of customers and why IS NULL is appropriate."
        ]
      }
    }
  ],
  "project": {
    "id": "project",
    "title": "Independent mini-project: find gaps in customer activity",
    "problem": "Choose the appropriate approach to return id and name of customers who have no orders with amount >= 1000. A customer with only smaller orders should be included. A customer with at least one qualifying order should be excluded, even if they also have a smaller order. Explain where you apply the amount condition, give one counterexample to a tempting wrong query, and describe verification. All necessary SELECT, JOIN, ON, WHERE and NULL concepts are taught above; this is a new application of their combination.",
    "reference": "SELECT c.id, c.name FROM customers AS c LEFT JOIN orders AS o ON c.id = o.customer_id AND o.amount >= 1000 WHERE o.id IS NULL;",
    "hints": [
      "Think of the relationship as a qualifying order, rather than any order.",
      "The ON condition can include both the identifier relationship and the minimum amount."
    ],
    "rubric": [
      "Returns the correct population across multiple datasets.",
      "Explains why the qualifying amount belongs in the matching rule for this approach.",
      "Provides a counterexample and a test; explanation requires human review."
    ]
  },
  "sources": [
    {
      "title": "Microsoft Learn: Combine multiple tables with JOINs in T-SQL",
      "url": "https://learn.microsoft.com/en-us/training/modules/query-multiple-tables-with-joins/",
      "mapping": "Supplementary introduction, join concepts, inner and outer joins; cross/self joins are outside pilot scope. SELECT/filter prerequisites are taught by our bridge.",
      "verification": "Official module objectives and prerequisites inspected 4 December 2026; unit-level alignment is partial and awaits independent content review.",
      "cost": "No pilot payment required; provider credential/exam/lab terms not verified here.",
      "credential": "No external credential awarded or verified by this pilot."
    },
    {
      "title": "SQLite SELECT documentation",
      "url": "https://www.sqlite.org/lang_select.html",
      "mapping": "Engine syntax reference for SELECT, ON, WHERE and join processing.",
      "verification": "Official documentation inspected 4 December 2026; linked, not copied into model context.",
      "cost": "Public reference; no credential."
    }
  ]
};
