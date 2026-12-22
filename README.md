# Zonificaciones de Mendoza

Visor de comparación entre la clasificación territorial provincial y la zona catastral de cada parcela de Mendoza. Ambas capas se activan en forma independiente. Los interruptores y la búsqueda conservan la posición del mapa y la selección.

## Consulta

- La búsqueda de NC admite 16 y 21 dígitos y conserva los ceros iniciales. Consulta los 18 WFS sin limitarse a la vista. Si falta la gráfica y la NC es posicional, centra un punto aproximado sin asignar zona ni seleccionar parcelas vecinas. Si falla algún servicio, avisa que la consulta quedó incompleta y ofrece reintentar. Las unidades alternativas requieren selección manual. Se puede abrir una consulta con `#nc=152483202627889600001`.
- Latitud y longitud, coordenadas copiadas de Maps, URL de Maps con coordenadas, direcciones, localidades y clic en el mapa.
- En una consulta por punto, la ficha muestra la categoría provincial **en ese punto** y la categoría ATM **de la parcela**. Una parcela puede cruzar más de una zona provincial.

## Cartografía

La capa provincial contiene las 1.409 geometrías representables del conjunto consultado el 26/11/2026. Otros 17 registros carecían de geometría. La cartografía conserva las cuatro categorías y los huecos de los polígonos. Rural no irrigado se representa como Secano.

La vista general ATM es un mosaico de las 18 capas departamentales, generado el 26/11/2026 a partir del atributo parcelario `ZONA`. Desde el zoom 12 se solicita la cartografía en línea para la extensión visible. En el zoom de parcela se dibujan sus linderos. La selección y la búsqueda catastral consultan el parcelario en línea. El servicio del visor devuelve geometría, nomenclatura, categoría y departamento.

## Ejecutar y publicar

Requiere Node 22 o posterior. Ejecutar `npm ci`, `npm test` y `npm run dev`. Para Cloudflare Pages, rama `main`, comando `npm run build`, salida `dist`. El build incluye un Worker para las rutas `/api/*`. El proyecto se diseñó para acceso público por enlace.

Los insumos cartográficos ya están incluidos. Para actualizar la vista general, ejecutar `python3 scripts/overview.py /ruta/cache-nueva` con Pillow instalado. Para actualizar la capa provincial, entregar a `node scripts/province.mjs archivo.geojson` la colección WFS completa con `clasificac` y geometría. La generación controla el número de registros y conserva sólo la clasificación y la geometría.
