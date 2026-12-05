// Libro de Excel (.xlsx) sencillo: es un ZIP con unos pocos archivos XML.
// Los textos van como texto literal, así Excel nunca los toma como fórmulas.
import { crc32, deflateRawSync } from 'node:zlib';

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const PRINCIPAL = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const RELACIONES = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const TIPO = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

// Una celda de fecha: new Fecha('2026-12-05').
export class Fecha {
  constructor(texto) {
    // Excel cuenta los días desde el 30/12/1899.
    this.numero = (Date.parse(`${texto}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86_400_000;
  }
}

const escapar = (texto) =>
  String(texto)
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const columna = (i) => (i < 26 ? '' : columna(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26));

// Estilos: 1 = título, 2 = celda con borde, 3 = fecha con borde.
function celda(valor, ref, esTitulo) {
  const estilo = esTitulo ? 1 : 2;
  if (valor instanceof Fecha) return `<c r="${ref}" s="3"><v>${valor.numero}</v></c>`;
  if (typeof valor === 'number') return `<c r="${ref}" s="${estilo}"><v>${valor}</v></c>`;
  return `<c r="${ref}" s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${escapar(valor)}</t></is></c>`;
}

function hojaXml({ anchos, filas }) {
  const datos = filas
    .map(
      (fila, f) =>
        `<row r="${f + 1}">${fila.map((v, c) => celda(v, `${columna(c)}${f + 1}`, f === 0)).join('')}</row>`,
    )
    .join('');
  const cols = anchos
    .map((ancho, i) => `<col min="${i + 1}" max="${i + 1}" width="${ancho}" customWidth="1"/>`)
    .join('');

  return (
    `${XML}<worksheet xmlns="${PRINCIPAL}">` +
    // La fila de títulos queda fija al bajar.
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    `<cols>${cols}</cols><sheetData>${datos}</sheetData>` +
    `<autoFilter ref="A1:${columna(anchos.length - 1)}${filas.length}"/></worksheet>`
  );
}

const ESTILOS =
  `${XML}<styleSheet xmlns="${PRINCIPAL}">` +
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>' +
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FF0F5C3A"/></patternFill></fill></fills>' +
  '<borders count="2"><border/><border><left style="thin"><color rgb="FFC9D6CC"/></left>' +
  '<right style="thin"><color rgb="FFC9D6CC"/></right><top style="thin"><color rgb="FFC9D6CC"/></top>' +
  '<bottom style="thin"><color rgb="FFC9D6CC"/></bottom></border></borders>' +
  '<cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/>' +
  '<xf fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>' +
  '<xf borderId="1" applyBorder="1"/>' +
  '<xf numFmtId="14" borderId="1" applyNumberFormat="1" applyBorder="1"/>' +
  '</cellXfs></styleSheet>';

function zip(archivos) {
  const cuerpos = [];
  const indice = [];
  let posicion = 0;

  for (const [nombre, texto] of archivos) {
    const original = Buffer.from(texto);
    const datos = deflateRawSync(original);
    const ruta = Buffer.from(nombre);

    // Campos comunes a la cabecera de cada archivo y a su entrada del índice.
    const comun = Buffer.alloc(26);
    comun.writeUInt16LE(20, 0); // versión necesaria
    comun.writeUInt16LE(0x0800, 2); // nombres en UTF-8
    comun.writeUInt16LE(8, 4); // comprimido con deflate
    comun.writeUInt16LE(0x21, 8); // fecha 01/01/1980
    comun.writeUInt32LE(crc32(original), 10);
    comun.writeUInt32LE(datos.length, 14);
    comun.writeUInt32LE(original.length, 18);
    comun.writeUInt16LE(ruta.length, 22);

    const local = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), comun, ruta, datos]);
    const entrada = Buffer.alloc(46);
    entrada.write('PK\x01\x02', 0, 'latin1');
    entrada.writeUInt16LE(20, 4);
    comun.copy(entrada, 6);
    entrada.writeUInt32LE(posicion, 42);

    cuerpos.push(local);
    indice.push(Buffer.concat([entrada, ruta]));
    posicion += local.length;
  }

  const directorio = Buffer.concat(indice);
  const final = Buffer.alloc(22);
  final.write('PK\x05\x06', 0, 'latin1');
  final.writeUInt16LE(archivos.length, 8);
  final.writeUInt16LE(archivos.length, 10);
  final.writeUInt32LE(directorio.length, 12);
  final.writeUInt32LE(posicion, 16);
  return Buffer.concat([...cuerpos, directorio, final]);
}

// hojas: [{ nombre, anchos: [..], filas: [[títulos], [valores], ...] }]
export function crearLibro(hojas) {
  const nombres = hojas.map((h) => escapar(h.nombre.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31)));
  const numeros = hojas.map((_, i) => i + 1);

  return zip([
    [
      '[Content_Types].xml',
      `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        `<Override PartName="/xl/workbook.xml" ContentType="${TIPO}.sheet.main+xml"/>` +
        `<Override PartName="/xl/styles.xml" ContentType="${TIPO}.styles+xml"/>` +
        numeros
          .map((n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="${TIPO}.worksheet+xml"/>`)
          .join('') +
        '</Types>',
    ],
    [
      '_rels/.rels',
      `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="${RELACIONES}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ],
    [
      'xl/workbook.xml',
      `${XML}<workbook xmlns="${PRINCIPAL}" xmlns:r="${RELACIONES}"><sheets>` +
        nombres.map((nombre, i) => `<sheet name="${nombre}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') +
        '</sheets></workbook>',
    ],
    [
      'xl/_rels/workbook.xml.rels',
      `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        numeros
          .map((n) => `<Relationship Id="rId${n}" Type="${RELACIONES}/worksheet" Target="worksheets/sheet${n}.xml"/>`)
          .join('') +
        `<Relationship Id="rId${hojas.length + 1}" Type="${RELACIONES}/styles" Target="styles.xml"/></Relationships>`,
    ],
    ['xl/styles.xml', ESTILOS],
    ...hojas.map((hoja, i) => [`xl/worksheets/sheet${i + 1}.xml`, hojaXml(hoja)]),
  ]);
}
