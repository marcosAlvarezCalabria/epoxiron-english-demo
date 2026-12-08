# Facturación local de la demo

Selecciona entre uno y cien albaranes revisados del mismo cliente y comprueba su
ficha fiscal. La API calcula los importes a partir de las líneas guardadas y
genera una vista previa con un token firmado, ligado a la selección, su contenido
y la cuenta autenticada. La emisión exige confirmar explícitamente la revisión.

Al emitir, una única transacción de PostgreSQL asigna el número de la serie
`DEMO-INV`, registra líneas e importes y marca los albaranes como facturados.
Repetir la solicitud confirmada para la misma selección devuelve la factura
existente. Cada albarán puede quedar vinculado a una sola factura.

Las facturas emitidas se pueden descargar en PDF en inglés y español. Se pueden
marcar como pagadas o anuladas mediante confirmación. La anulación conserva el
vínculo con los albaranes. El impuesto es ilustrativo y el documento de la demo
carece de validez fiscal.

Para actualizar la base local existente, ejecuta `pnpm --dir api prisma:migrate`.
Las migraciones históricas y sus columnas se conservan. Prisma excluye del
cliente las columnas de la integración retirada y la demo solo muestra las
facturas con estado local. La migración de retirada permite emitir sin utilizar
el identificador antiguo.
