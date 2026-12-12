# AniTrack 2.0

Aplicación web progresiva para descubrir anime y organizar una biblioteca personal.

## Archivos
Sube **el contenido** de esta carpeta a la raíz del repositorio GitHub Pages:
- `index.html`
- `styles.css`
- `app.js`
- `manifest.webmanifest`
- `sw.js`
- `icon-192.svg`

## Publicación
GitHub → Settings → Pages → Deploy from a branch → `main` → `/(root)`.

## Datos
La aplicación migra automáticamente la biblioteca anterior guardada bajo `anitrack-library-v1` y la conserva en `anitrack-library-v2`. También permite exportar e importar respaldos JSON.

## Catálogo
Usa la API pública GraphQL de AniList. La exploración carga 30 resultados por página y permite cargar más. Requiere conexión a internet.

## Nota
La cantidad de episodios desconocida se puede registrar manualmente. Para series con cantidad conocida se muestra un selector visual de episodios.
