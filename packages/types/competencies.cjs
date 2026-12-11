const skills = [
  { id: 'programming', title: 'Programming', aliases: [] },
  { id: 'programming.fundamentals', title: 'Programming fundamentals', aliases: ['Programming basics'], parentId: 'programming' },
  { id: 'programming.python', title: 'Python', aliases: ['Python 3'], parentId: 'programming', prerequisites: ['programming.fundamentals'] },
  { id: 'programming.java', title: 'Java', aliases: [], parentId: 'programming' },
  { id: 'programming.c', title: 'C', aliases: [], parentId: 'programming' },
  { id: 'programming.cpp', title: 'C++', aliases: ['CPP'], parentId: 'programming' },
  { id: 'programming.rust', title: 'Rust', aliases: [], parentId: 'programming' },
  { id: 'programming.javascript', title: 'JavaScript', aliases: ['JS'], parentId: 'programming' },
  { id: 'algorithms', title: 'Data structures and algorithms', aliases: ['DSA'] },
  { id: 'algorithms.sequences', title: 'Sequence traversal', aliases: [], parentId: 'algorithms', prerequisites: ['programming.fundamentals'] },
  { id: 'databases', title: 'Databases', aliases: ['DBMS'] },
  { id: 'databases.sql', title: 'SQL', aliases: ['Structured Query Language'], parentId: 'databases' },
  { id: 'databases.sql.selection', title: 'SQL selection and filtering', aliases: ['SQL filtering'], parentId: 'databases.sql' },
  { id: 'databases.sql.joins', title: 'SQL joins', aliases: ['Relational joins'], parentId: 'databases.sql', prerequisites: ['databases.sql.selection'] },
  { id: 'analytics', title: 'Data analytics', aliases: ['Data analysis'] },
  { id: 'web', title: 'Web development', aliases: [] },
  { id: 'web.http', title: 'HTTP', aliases: ['Hypertext Transfer Protocol'], parentId: 'web' },
  { id: 'operations', title: 'DevOps', aliases: ['Development operations'] },
  { id: 'ai-ml', title: 'AI and machine learning', aliases: ['AI/ML'] },
  { id: 'computer-science', title: 'Computer science fundamentals', aliases: ['CS fundamentals'] },
  { id: 'security', title: 'Security', aliases: ['Cybersecurity'] },
  { id: 'security.identity', title: 'Authentication and authorization', aliases: ['Access control'], parentId: 'security' },
];

const normalize = value => value.trim().toLowerCase().replace(/\s+/g, ' ');
const lookup = new Map(skills.flatMap(skill => [skill.id, skill.title, ...skill.aliases].map(label => [normalize(label), skill])));

const findSkill = name => lookup.get(normalize(name));

module.exports = { skills, findSkill };
