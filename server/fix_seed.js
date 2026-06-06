const fs = require('fs');
const p = 'C:/Users/Ryan/Desktop/projects/low_code_platform1/server/src/seed.ts';
let c = fs.readFileSync(p, 'utf8');

// Add data dict after permissions
c = c.replace(
  "{ name: '系统设置', code: 'system:settings', type: 'menu', icon: 'Tools', sort: 7 },\n      { name: '审计日志', code: 'audit:log', type: 'menu', icon: 'Clock', sort: 8 },\n    ],",
  "{ name: '数据字典', code: 'system:dict', type: 'menu', icon: 'Notebook', sort: 7 },\n      { name: '系统设置', code: 'system:settings', type: 'menu', icon: 'Tools', sort: 8 },\n      { name: '审计日志', code: 'audit:log', type: 'menu', icon: 'Clock', sort: 9 },\n    ],"
);

// Add sub-permissions after audit:log
c = c.replace(
  "'audit:log': [\n    { name: '查看日志', code: 'audit:log:view', type: 'button', icon: null, sort: 1 },\n  ],",
  "'audit:log': [\n    { name: '查看日志', code: 'audit:log:view', type: 'button', icon: null, sort: 1 },\n  ],\n  'system:dict': [\n    { name: '字典列表', code: 'system:dict:list', type: 'button', icon: null, sort: 1 },\n    { name: '创建字典', code: 'system:dict:create', type: 'button', icon: null, sort: 2 },\n    { name: '编辑字典', code: 'system:dict:edit', type: 'button', icon: null, sort: 3 },\n    { name: '删除字典', code: 'system:dict:delete', type: 'button', icon: null, sort: 4 },\n  ],"
);

fs.writeFileSync(p, c);
console.log('Done');
