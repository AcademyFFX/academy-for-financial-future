import nextVitals from 'eslint-config-next/core-web-vitals';
export default [...nextVitals,{ignores:['.next/**','node_modules/**','mobile/**','next-env.d.ts']}];
