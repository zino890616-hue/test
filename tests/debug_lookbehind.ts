const str1 = '"pattern": "单据编号：(?<value>PS\\d+)"';
const str2 = '"pattern": "单据编号：(?<value>PS\\\\d+)"';

const regex = /(?<!\\)\\(?!["\\\/bfnrtu])/g;

console.log('Original 1:', str1);
console.log('Cleaned 1 :', str1.replace(regex, '\\\\'));

console.log('Original 2:', str2);
console.log('Cleaned 2 :', str2.replace(regex, '\\\\'));
