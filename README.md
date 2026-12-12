# AniTrack

PWA de biblioteca personal de anime, con estética oscura y acentos violetas.

## Funciones del prototipo
- Búsqueda de anime mediante la API pública de AniList.
- Portadas en cuadrícula de tres columnas en móvil.
- Biblioteca local: viendo, visto, pendiente, pausado y abandonado.
- Favoritos, puntuación personal y episodios vistos.
- Estadísticas básicas y estimación de horas.
- Exportación e importación de copia de seguridad JSON.
- PWA instalable y caché básica para la interfaz.

## Publicar en GitHub Pages
1. Crea un repositorio llamado `AniTrack` (o el nombre que prefieras).
2. Sube el contenido de esta carpeta a la raíz del repositorio.
3. En Settings → Pages, selecciona Deploy from a branch, `main` y `/ (root)`.
4. Abre la URL publicada. La búsqueda de catálogo requiere conexión a internet.

## Notas
- La biblioteca se guarda en `localStorage` del navegador. Exporta respaldos periódicamente.
- La información del catálogo se consulta desde AniList; las portadas y metadatos dependen de su disponibilidad.
- La estimación de horas usa episodios registrados × duración por episodio. No representa tiempo real de reproducción.
