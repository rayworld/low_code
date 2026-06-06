import fs from 'fs';
let p = 'C:/Users/Ryan/Desktop/projects/low_code_platform1/client/src/router/index.ts';
let c = fs.readFileSync(p, 'utf8');

c = c.replace(
  "path: 'forms',\n          name: 'Forms',\n          component: () => import('../views/PlaceholderView.vue'),\n          meta: { title: '表单管理' },",
  "path: 'forms',\n          name: 'Forms',\n          component: () => import('../views/FormItemsView.vue'),"
);

c = c.replace(
  "path: 'pages',\n          name: 'Pages',\n          component: () => import('../views/PlaceholderView.vue'),\n          meta: { title: '页面管理' },",
  "path: 'pages',\n          name: 'Pages',\n          component: () => import('../views/PageItemsView.vue'),"
);

fs.writeFileSync(p, c);
console.log('Done');
