// Pintu masuk untuk "Setup Node.js App" di cPanel / shared hosting: pemuatnya memakai require(),
// sedangkan server ditulis sebagai modul ES, jadi dimuat lewat import().
import('./server/index.mjs').catch((e) => {
  console.error(e)
  process.exit(1)
})
