// Legacy command. Rebuild only from the reviewed sources; do not patch one field in place.
console.warn('此旧命令已改为离线重建。请使用 npm run generate-data。');
await import('./generate-data.mjs');
