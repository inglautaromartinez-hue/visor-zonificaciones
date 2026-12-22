// IDECAM · Localización de nomenclaturas catastrales de Mendoza.
// Se usa sin dependencias en páginas estáticas o mediante import por efecto lateral.
(function (root) {
  'use strict';
  const endpoint = 'https://geonode-cam.marketsis.com.ar/geoserver/wfs';
  const departments = [
  ['01', 'Capital', 'CAPITAL', [-68.962, -32.944, -68.668, -32.861]],
  ['03', 'Las Heras', 'LAS_HERAS', [-70.072, -33.052, -68.508, -31.962]],
  ['04', 'Guaymallén', 'GUAYMALLEN', [-68.841, -32.994, -68.636, -32.829]],
  ['05', 'Godoy Cruz', 'GODOY_CRUZ', [-69.011, -32.961, -68.789, -32.897]],
  ['06', 'Luján de Cuyo', 'lujan2', [-70.072, -33.38, -68.629, -32.62]],
  ['07', 'Maipú', 'MAIPU', [-68.863, -33.144, -68.454, -32.838]],
  ['08', 'San Martín', 'SAN_MARTIN', [-68.884, -33.197, -67.947, -32.717]],
  ['09', 'Junín', 'JUNIN', [-69.266, -34.647, -68.255, -32.96]],
  ['10', 'Rivadavia', 'RIVADAVIA', [-69.003, -33.735, -68.279, -32.72]],
  ['11', 'Santa Rosa', 'SANTA_ROSA', [-68.836, -34.593, -67.501, -32.786]],
  ['12', 'La Paz', 'LA_PAZ', [-67.926, -34.304, -66.708, -32.969]],
  ['13', 'Lavalle', 'LAVALLE', [-68.967, -33.391, -67.158, -32.072]],
  ['14', 'Tupungato', 'TUPUNGATO', [-69.772, -33.548, -68.811, -33.048]],
  ['15', 'Tunuyán', 'TUNUYAN', [-69.89, -33.859, -68.852, -33.358]],
  ['16', 'San Carlos', 'SAN_CARLOS', [-69.912, -34.7, -68.276, -32.929]],
  ['17', 'San Rafael', 'SAN_RAFAEL', [-70.091, -36.013, -66.708, -32.607]],
  ['18', 'General Alvear', 'GENERAL_ALVEAR', [-67.742, -36.017, -66.453, -34.486]],
  ['19', 'Malargüe', 'MALARGUE', [-70.629, -37.565, -68.234, -32.876]],
  ].map(([id, name, suffix, bounds]) => ({
    id, name, bounds, layer: 'geonode:' + (id === '06' ? suffix : 'a__LGS_GRP_oct_' + suffix),
  }));

  function normalize(raw) {
    if (typeof raw !== 'string' || raw.length > 48 || !/^\d+(?:[.\s/-]+\d+)*$/.test(raw.trim())) return '';
    const digits = raw.replace(/\D/g, '');
    return /^\d{16}(?:\d{5})?$/.test(digits) ? digits : '';
  }

  // Inversa Gauss-Krüger, POSGAR 2007 / Argentina 2, seguida de la traslación
  // geocéntrica a WGS 84 usada en PortalGIS. Longitud y latitud en grados.
  function inverse(east, north) {
    const a = 6378137, f = 1 / 298.257223563, e2 = f * (2 - f), ep = e2 / (1 - e2);
    const n = f / (2 - f), n2 = n * n, n3 = n2 * n, n4 = n2 * n2;
    const radius = a / (1 + n) * (1 + n2 / 4 + n4 / 64);
    const mu = north / radius - Math.PI / 2;
    const foot = mu + (1.5*n - 27*n3/32)*Math.sin(2*mu) + (21*n2/16 - 55*n4/32)*Math.sin(4*mu)
      + 151*n3/96*Math.sin(6*mu) + 1097*n4/512*Math.sin(8*mu);
    const sin = Math.sin(foot), cos = Math.cos(foot), t = Math.tan(foot);
    const T = t*t, C = ep*cos*cos, N = a / Math.sqrt(1 - e2*sin*sin);
    const D = (east - 2500000)/N, D2 = D*D;
    const lat = foot - (1+C)*t*D2*(1/2 - D2*(5+3*T+10*C-4*C*C-9*ep)/24
      + D2*D2*(61+90*T+298*C+45*T*T-252*ep-3*C*C)/720);
    const lon = -69*Math.PI/180 + D/cos*(1 - D2*(1+2*T+C)/6
      + D2*D2*(5-2*C+28*T-3*C*C+8*ep+24*T*T)/120);
    const u = a / Math.sqrt(1 - e2*Math.sin(lat)**2);
    const x = u*Math.cos(lat)*Math.cos(lon)-0.41, y = u*Math.cos(lat)*Math.sin(lon)+0.46;
    const z = u*(1-e2)*Math.sin(lat)-0.35, r = Math.hypot(x, y);
    const b = a * (1-f), v = Math.atan2(a*z, b*r);
    return [Math.atan2(y,x)*180/Math.PI,
      Math.atan2(z+ep*b*Math.sin(v)**3,r-e2*a*Math.cos(v)**3)*180/Math.PI];
  }

  function position(raw) {
    const m = /^(\d{2})(2\d{6})([56]\d{6})(?:\d{5})?$/.exec(normalize(raw));
    const area = m && departments.find(d => d.id === m[1]);
    if (!area) return null;
    const p = inverse(+m[2], +m[3]);
    const inside = ([w,s,e,n]) => p[0] >= w && p[0] <= e && p[1] >= s && p[1] <= n;
    return inside([-70.63,-37.58,-66.43,-31.97]) && inside(area.bounds) ? p : null;
  }

  const fields = ['NOMENCLATU','PADRON','NRO_PLANO','DEPARTAMEN','DISTRITO','ZONA'];
  function sanitize(item, prefix, group) {
    const p = item.properties || {}, nc = String(p.NOMENCLATU ?? '').trim();
    if (!nc.startsWith(prefix) || !/^\d{16}(?:\d{5})?$/.test(nc)) throw Error('NC ajena a la consulta');
    const g = item.geometry;
    if (g != null && (!['MultiPolygon','Polygon'].includes(g.type) || !Array.isArray(g.coordinates) ||
        !g.coordinates.length)) throw Error('Geometría parcelaria inválida');
    const owner = group.length === 1 ? group[0] : group.find(d => String(item.id || '').startsWith(d.layer.slice(8)+'.'));
    const properties = Object.fromEntries(fields.filter(k => p[k] != null).map(k => [k,p[k]]));
    properties.NOMENCLATU = nc;
    if (!properties.DEPARTAMEN && owner) properties.DEPARTAMEN = owner.name;
    return {type:'Feature', id:item.id, properties, geometry:g || null};
  }

  async function batch(group, digits, signal, exact = false) {
    const prefix = digits.slice(0,16);
    const filter = exact ? "NOMENCLATU = '" + digits + "'" : "NOMENCLATU LIKE '" + prefix + "%'";
    const props = ['the_geom', ...fields].join(',');
    const params = new URLSearchParams({
      service:'WFS',version:'1.0.0',request:'GetFeature',outputFormat:'application/json',
      srsName:'EPSG:4326',maxFeatures:'100',typeName:group.map(d => d.layer).join(','),
      propertyName:group.length === 1 ? props : group.map(() => '(' + props + ')').join(''),
      CQL_FILTER:group.map(() => '('+filter+')').join(';'),
    });
    const active = AbortSignal.any([signal, AbortSignal.timeout(10500)]);
    const response = await fetch(endpoint + '?' + params, {signal:active, credentials:'omit'});
    if (!response.ok) throw Error('WFS ' + response.status);
    const data = await response.json();
    if (!Array.isArray(data.features)) throw Error('Respuesta WFS inválida');
    const count = data.features.length;
    const rawTotal = data.totalFeatures ?? data.numberMatched;
    const total = rawTotal === 'unknown' || rawTotal == null ? null : Number(rawTotal);
    if ((total != null && (!Number.isInteger(total) || total < count || (!count && total))) ||
        (data.numberReturned != null && +data.numberReturned !== count)) throw Error('Recuento WFS inválido');
    const matches = data.features.map(item => sanitize(item, exact ? digits : prefix, group));
    if (!exact && digits.length === 21 && (total == null ? count >= 100 : total > count)) {
      const verified = await batch(group, digits, signal, true);
      if (verified.length) return verified;
    }
    return matches;
  }

  async function lookup(raw, options = {}) {
    const digits = normalize(raw), point = position(raw), signal = options.signal;
    signal?.throwIfAborted();
    const failed = [], matches = [];
    const result = (status,title,message,features=[]) => ({digits,point,status,failed,features,title,message});
    if (!digits) return result('invalid','Revisá la nomenclatura','Ingresá 16 o 21 dígitos.');
    const deadline = AbortSignal.timeout(26000);
    const active = signal ? AbortSignal.any([signal,deadline]) : deadline;
    const sources = [...departments].sort((a,b) => +(b.id === digits.slice(0,2)) - +(a.id === digits.slice(0,2)));
    let checked = 0;
    async function visit(group) {
      signal?.throwIfAborted();
      try {
        active.throwIfAborted();
        matches.push(...await batch(group,digits,active));
      } catch (error) {
        signal?.throwIfAborted();
        if (group.length > 1 && !deadline.aborted) {
          for (const department of group) await visit([department]);
          return;
        }
        failed.push(...group.map(d => d.name));
      }
      checked += group.length;
      options.progress?.(checked,sources.length);
    }
    const jobs = [];
    for (let start=0;start<sources.length;start+=3) jobs.push(visit(sources.slice(start,start+3)));
    await Promise.all(jobs);
    signal?.throwIfAborted();
    failed.sort((a,b) => a.localeCompare(b,'es'));
    matches.sort((a,b) => a.properties.NOMENCLATU.localeCompare(b.properties.NOMENCLATU));
    const exact = digits.length === 16 ? matches : matches.filter(f => f.properties.NOMENCLATU === digits);
    const found = exact.filter(f => f.geometry);
    const note = point ? 'Ubicación aproximada según la NC. ' : '';
    if (failed.length) {
      const reason = failed.length === sources.length ? 'No se pudo consultar ningún WFS parcelario.'
        : failed.length === 1 ? 'Faltó verificar ' + failed[0] + '.'
        : 'Faltó verificar ' + failed.length + ' de ' + sources.length + ' departamentos.';
      return result('incomplete','Consulta incompleta',note+reason,found);
    }
    if (found.length === 1 && exact.length === 1) return result('found','Parcela encontrada','Coincidencia en el parcelario provincial.',found);
    if (found.length) return result('multiple','Varias coincidencias','Elegí la parcela que querés consultar.',found);
    const title = point ? 'Ubicación aproximada' : 'Sin geometría parcelaria';
    const suffix = point ? ' El punto calculado desde la NC no delimita la parcela.' : '';
    if (exact.length) return result('no-geometry',title,'La NC figura en el WFS sin geometría.'+suffix);
    if (matches.length) return result('alternatives',title,'El WFS solo encontró otras unidades de la matriz.'+suffix,matches.filter(f=>f.geometry));
    return result('missing',title,'No se encontró la NC en los 18 WFS parcelarios.'+suffix);
  }
  root.IdecamNC = Object.freeze({position,normalize,lookup});
})(globalThis);
