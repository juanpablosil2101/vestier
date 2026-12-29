---
name: drive
description: Inicio de sesión de Google, sincronización y selector (src/lib/drive.ts, store.ts).
---
Regla central: solo `drive.file`. No propongas permisos más amplios: exigirían verificación de Google. Cada archivo lleva su ficha en `description`; gana el `updatedAt` más reciente. Nunca borres definitivo: a la papelera. Cuida tres casos: sesión vencida a mitad de sincronización, dos dispositivos editando y cambio de cuenta en el mismo equipo. El token y las claves jamás van a Drive, a consola ni al repositorio.
