import ExcelJS from 'exceljs';
import {
  aggregatePlayerStats,
  calcAVG,
  calcERA,
  outsToIp,
  paToCode,
  type ParticipationEvalRow,
} from './baseball';
import type { Categoria, Equipo, EstadisticaJuego, Juego, Jugador } from './types';

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FF000000' } },
  left: { style: 'thin', color: { argb: 'FF000000' } },
  bottom: { style: 'thin', color: { argb: 'FF000000' } },
  right: { style: 'thin', color: { argb: 'FF000000' } },
};

function sanitizeSheetName(name: string): string {
  return name.replace(/[:\\/?*\[\]]/g, '').slice(0, 31) || 'Equipo';
}

function addTeamColectivoSheet(
  wb: ExcelJS.Workbook,
  sheetName: string,
  equipo: Equipo,
  categoria: Categoria,
  jugadoresEquipo: Jugador[],
  statsEquipo: EstadisticaJuego[],
  gamesCount: number
) {
  const ws = wb.addWorksheet(sheetName);
  const players = aggregatePlayerStats(jugadoresEquipo, [equipo], statsEquipo, categoria);

  // Anchos de columna
  ws.getColumn(1).width = 5;
  ws.getColumn(2).width = 34;
  for (let c = 3; c <= 35; c++) {
    ws.getColumn(c).width = c === 35 ? 7.5 : 5.5;
  }

  // Fila 1: TOTAL COLECTIVO
  ws.mergeCells('A1:AI1');
  const r1 = ws.getCell('A1');
  r1.value = 'TOTAL COLECTIVO';
  r1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0000CC' } };
  r1.font = { color: { argb: 'FFFFFFFF' }, bold: true, size: 11 };
  r1.alignment = { horizontal: 'center', vertical: 'middle' };

  // Fila 2: EQUIPO ESTADISTICA y CATEGORIA
  ws.mergeCells('A2:B2');
  ws.getCell('A2').value = 'EQUIPO ESTADISTICA →';
  ws.getCell('A2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4B084' } };
  ws.getCell('A2').font = { bold: true, size: 10 };
  ws.getCell('A2').alignment = { horizontal: 'center', vertical: 'middle' };

  ws.mergeCells('C2:R2');
  ws.getCell('C2').value = `${equipo.numero}.- ${equipo.nombre}`;
  ws.getCell('C2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFC000' } };
  ws.getCell('C2').font = { bold: true, size: 11 };
  ws.getCell('C2').alignment = { horizontal: 'center', vertical: 'middle' };

  ws.mergeCells('S2:V2');
  ws.getCell('S2').value = 'CATEGORIA →';
  ws.getCell('S2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4B084' } };
  ws.getCell('S2').font = { bold: true, size: 10 };
  ws.getCell('S2').alignment = { horizontal: 'center', vertical: 'middle' };

  ws.mergeCells('W2:AI2');
  ws.getCell('W2').value = categoria.nombre.toUpperCase();
  ws.getCell('W2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFC000' } };
  ws.getCell('W2').font = { bold: true, size: 11 };
  ws.getCell('W2').alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(2).height = 24;

  // Fila 3: OFENSIVA / PICHEO
  ws.mergeCells('C3:R3');
  ws.getCell('C3').value = 'OFENSIVA';
  ws.getCell('C3').font = { bold: true, size: 10 };
  ws.getCell('C3').alignment = { horizontal: 'center', vertical: 'middle' };

  ws.mergeCells('S3:AI3');
  ws.getCell('S3').value = 'PICHEO';
  ws.getCell('S3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFD966' } };
  ws.getCell('S3').font = { bold: true, size: 10 };
  ws.getCell('S3').alignment = { horizontal: 'center', vertical: 'middle' };

  for (let c = 3; c <= 35; c++) {
    ws.getRow(3).getCell(c).border = THIN_BORDER;
  }

  // Fila 4: Encabezados de columnas
  const headers = [
    'N°',
    'NOMBRE JUGADOR',
    'AL',
    'VB',
    'H',
    '2B',
    '3B',
    'HR',
    'K',
    'CA',
    'CI',
    'BR',
    'BB',
    'DB',
    'SF',
    'IN',
    'IJ',
    'AVG',
    'IP',
    'VB',
    'C',
    'CL',
    'H',
    '2B',
    '3B',
    'HR',
    'K',
    'BB',
    'DB',
    'W',
    'G',
    'P',
    'E',
    'JS',
    'EFEC.',
  ];
  const headerRow = ws.getRow(4);
  headers.forEach((h, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = h;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0000CC' } };
    cell.font = { color: { argb: 'FFFFFFFF' }, bold: true, size: 9 };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = THIN_BORDER;
  });

  // Totales acumulados
  const tot = {
    al: 0,
    vb: 0,
    h: 0,
    dobles: 0,
    triples: 0,
    hr: 0,
    k: 0,
    ca: 0,
    ci: 0,
    br: 0,
    bb: 0,
    db: 0,
    sf: 0,
    in_interf: 0,
    ij_outs: 0,
    ip_outs: 0,
    p_vb: 0,
    p_c: 0,
    p_cl: 0,
    p_h: 0,
    p_2b: 0,
    p_3b: 0,
    p_hr: 0,
    p_k: 0,
    p_bb: 0,
    p_db: 0,
    p_w: 0,
    p_g: 0,
    p_p: 0,
    p_e: 0,
    p_js: 0,
  };

  const totalSlots = Math.max(20, players.length);
  for (let i = 0; i < totalSlots; i++) {
    const rowNum = 5 + i;
    const row = ws.getRow(rowNum);
    const p = players[i];
    const zebraFill: ExcelJS.Fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: i % 2 === 0 ? 'FFD9E1F2' : 'FFFFFFFF' },
    };

    if (p) {
      tot.al += p.al;
      tot.vb += p.vb;
      tot.h += p.h;
      tot.dobles += p.dobles;
      tot.triples += p.triples;
      tot.hr += p.hr;
      tot.k += p.k;
      tot.ca += p.ca;
      tot.ci += p.ci;
      tot.br += p.br;
      tot.bb += p.bb;
      tot.db += p.db;
      tot.sf += p.sf;
      tot.in_interf += p.in_interf;
      tot.ij_outs += p.ij_outs;
      tot.ip_outs += p.ip_outs;
      tot.p_vb += p.p_vb;
      tot.p_c += p.p_c;
      tot.p_cl += p.p_cl;
      tot.p_h += p.p_h;
      tot.p_2b += p.p_2b;
      tot.p_3b += p.p_3b;
      tot.p_hr += p.p_hr;
      tot.p_k += p.p_k;
      tot.p_bb += p.p_bb;
      tot.p_db += p.p_db;
      tot.p_w += p.p_w;
      tot.p_g += p.p_g;
      tot.p_p += p.p_p;
      tot.p_e += p.p_e;
      tot.p_js += p.p_js;

      const vals: (string | number | null)[] = [
        p.jugador.numero,
        p.jugador.nombre,
        p.al,
        p.vb,
        p.h,
        p.dobles,
        p.triples,
        p.hr,
        p.k,
        p.ca,
        p.ci,
        p.br,
        p.bb,
        p.db,
        p.sf,
        p.in_interf,
        Number(outsToIp(p.ij_outs)),
        Math.round(p.avg),
        Number(outsToIp(p.ip_outs)),
        p.p_vb,
        p.p_c,
        p.p_cl,
        p.p_h,
        p.p_2b,
        p.p_3b,
        p.p_hr,
        p.p_k,
        p.p_bb,
        p.p_db,
        p.p_w,
        p.p_g,
        p.p_p,
        p.p_e,
        p.p_js,
        p.era !== null ? Number(p.era.toFixed(1)) : null,
      ];

      vals.forEach((v, idx) => {
        const cell = row.getCell(idx + 1);
        cell.value = v;
        cell.fill = zebraFill;
        cell.border = THIN_BORDER;
        cell.font = { size: 9, bold: idx === 0 };
        cell.alignment = {
          horizontal: idx === 1 ? 'left' : 'center',
          vertical: 'middle',
        };
        if (idx === 16 || idx === 18 || idx === 34) {
          cell.numFmt = '0.0';
        }
      });
    } else {
      for (let c = 1; c <= 35; c++) {
        const cell = row.getCell(c);
        cell.value = c === 1 ? i + 1 : null;
        cell.fill = zebraFill;
        cell.border = THIN_BORDER;
        cell.font = { size: 9, bold: c === 1 };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      }
    }
  }

  // Fila TOTALES COLECTIVO
  const totRowNum = 5 + totalSlots;
  const totRow = ws.getRow(totRowNum);
  ws.mergeCells(`A${totRowNum}:B${totRowNum}`);
  const teamAvg = calcAVG(tot.h, tot.vb);
  const teamEra = calcERA(tot.p_cl, tot.ip_outs, categoria.innings_categoria);

  const totVals: (string | number | null)[] = [
    'TOTALES COLECTIVO',
    null,
    tot.al,
    tot.vb,
    tot.h,
    tot.dobles,
    tot.triples,
    tot.hr,
    tot.k,
    tot.ca,
    tot.ci,
    tot.br,
    tot.bb,
    tot.db,
    tot.sf,
    tot.in_interf,
    Number(outsToIp(tot.ij_outs)),
    Math.round(teamAvg),
    Number(outsToIp(tot.ip_outs)),
    tot.p_vb,
    tot.p_c,
    tot.p_cl,
    tot.p_h,
    tot.p_2b,
    tot.p_3b,
    tot.p_hr,
    tot.p_k,
    tot.p_bb,
    tot.p_db,
    tot.p_w,
    tot.p_g,
    tot.p_p,
    tot.p_e,
    tot.p_js,
    teamEra !== null ? Number(teamEra.toFixed(2)) : null,
  ];

  totVals.forEach((v, idx) => {
    const c = idx + 1;
    const cell = totRow.getCell(c);
    if (c !== 2) cell.value = v;
    const color =
      c <= 2 ? 'FFC6E0B4' : c <= 18 ? 'FFFFE699' : 'FFC6E0B4';
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } };
    cell.font = { bold: true, size: 9 };
    cell.border = THIN_BORDER;
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    if (c === 17 || c === 19) cell.numFmt = '0.0';
    if (c === 35) cell.numFmt = '0.00';
  });

  // Fila JUEGOS
  const jgRowNum = totRowNum + 1;
  ws.mergeCells(`A${jgRowNum}:B${jgRowNum}`);
  const jgLabel = ws.getCell(`A${jgRowNum}`);
  jgLabel.value = 'JUEGOS';
  jgLabel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFCE4D6' } };
  jgLabel.font = { bold: true, size: 9 };
  jgLabel.alignment = { horizontal: 'center', vertical: 'middle' };
  jgLabel.border = THIN_BORDER;
  ws.getCell(`B${jgRowNum}`).border = THIN_BORDER;

  const jgVal = ws.getCell(`C${jgRowNum}`);
  jgVal.value = gamesCount;
  jgVal.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF00B0F0' } };
  jgVal.font = { bold: true, size: 9 };
  jgVal.alignment = { horizontal: 'center', vertical: 'middle' };
  jgVal.border = THIN_BORDER;
}

async function downloadWorkbook(wb: ExcelJS.Workbook, fileName: string) {
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportTeamColectivoExcel(
  equipo: Equipo,
  categoria: Categoria,
  jugadoresEquipo: Jugador[],
  statsEquipo: EstadisticaJuego[],
  gamesCount: number
) {
  const wb = new ExcelJS.Workbook();
  addTeamColectivoSheet(
    wb,
    sanitizeSheetName(`${equipo.numero}.- ${equipo.nombre}`),
    equipo,
    categoria,
    jugadoresEquipo,
    statsEquipo,
    gamesCount
  );
  const safeName = `${equipo.numero}_${equipo.nombre}`.replace(/[^a-zA-Z0-9_-]+/g, '_');
  await downloadWorkbook(wb, `Total_Colectivo_${safeName}.xlsx`);
}

export async function exportCategoryColectivoExcel(
  equipos: Equipo[],
  categoria: Categoria,
  jugadores: Jugador[],
  stats: EstadisticaJuego[],
  _juegos: Juego[],
  gamesCountByTeam?: Map<string, number>
) {
  const wb = new ExcelJS.Workbook();
  const usedNames = new Set<string>();

  for (const eq of equipos) {
    const jugEq = jugadores.filter((j) => j.equipo_id === eq.id);
    const stEq = stats.filter((s) => s.equipo_id === eq.id);
    const gamesCount = gamesCountByTeam
      ? gamesCountByTeam.get(eq.id) ?? 0
      : new Set(stEq.map((s) => s.juego_id)).size;

    let sheetName = sanitizeSheetName(`${eq.numero}.- ${eq.nombre}`);
    if (usedNames.has(sheetName)) {
      sheetName = sanitizeSheetName(`${eq.numero}_${eq.nombre}`);
    }
    usedNames.add(sheetName);

    addTeamColectivoSheet(wb, sheetName, eq, categoria, jugEq, stEq, gamesCount);
  }

  const safeCat = categoria.nombre.replace(/[^a-zA-Z0-9_-]+/g, '_');
  await downloadWorkbook(wb, `Total_Colectivo_${safeCat}_Todos_Equipos.xlsx`);
}

export async function exportParticipationExcel(
  equipo: Equipo,
  categoria: Categoria,
  j1Label: string,
  j2Label: string,
  rows: ParticipationEvalRow[]
) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Control Participacion');

  ws.columns = [
    { width: 6 },
    { width: 32 },
    { width: 8 },
    { width: 8 },
    { width: 8 },
    { width: 8 },
    { width: 8 },
    { width: 8 },
    { width: 26 },
    { width: 34 },
    { width: 14 },
  ];

  ws.mergeCells('A1:K1');
  const title = ws.getCell('A1');
  title.value = `CONTROL DE PARTICIPACIÓN - ${equipo.numero}.- ${equipo.nombre} (${categoria.nombre})`;
  title.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } };
  title.font = { color: { argb: 'FFFFFFFF' }, bold: true, size: 11 };
  title.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 24;

  ws.mergeCells('A2:K2');
  const sub = ws.getCell('A2');
  sub.value = `Juego 1: ${j1Label}  |  Juego 2: ${j2Label}  |  Juego Legal: ${categoria.juego_legal}.0 innings`;
  sub.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
  sub.font = { bold: true, size: 10 };
  sub.alignment = { horizontal: 'center', vertical: 'middle' };

  const headers = [
    'N°',
    'Jugador',
    'J1 AL',
    'J1 IJ',
    'J1 PA',
    'J2 AL',
    'J2 IJ',
    'J2 PA',
    'Condición Evaluada',
    'Detalle',
    'Estado',
  ];
  const hRow = ws.getRow(4);
  headers.forEach((h, i) => {
    const cell = hRow.getCell(i + 1);
    cell.value = h;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    cell.font = { color: { argb: 'FFFFFFFF' }, bold: true, size: 9 };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = THIN_BORDER;
  });

  const statusText: Record<ParticipationEvalRow['status'], string> = {
    incumple: 'INCUMPLE',
    cumple: 'CUMPLE',
    ausente: 'AUSENTE',
    normal: 'NORMAL',
  };
  const statusBg: Record<ParticipationEvalRow['status'], string> = {
    incumple: 'FFFEE2E2',
    cumple: 'FFDCFCE7',
    ausente: 'FFFEF3C7',
    normal: 'FFF8FAFC',
  };

  rows.forEach((r, idx) => {
    const row = ws.getRow(5 + idx);
    const vals = [
      r.jugador.numero,
      r.jugador.nombre,
      r.j1.al,
      outsToIp(r.j1.ijOuts),
      paToCode(r.j1.pa),
      r.j2.al,
      outsToIp(r.j2.ijOuts),
      paToCode(r.j2.pa),
      r.regla,
      r.detalle,
      statusText[r.status],
    ];
    vals.forEach((v, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = v;
      cell.border = THIN_BORDER;
      cell.font = { size: 9, bold: cIdx === 10 };
      cell.alignment = {
        horizontal: cIdx === 1 || cIdx === 8 || cIdx === 9 ? 'left' : 'center',
        vertical: 'middle',
      };
      if (cIdx === 10) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: statusBg[r.status] } };
      }
    });
  });

  const safeName = `${equipo.numero}_${equipo.nombre}`.replace(/[^a-zA-Z0-9_-]+/g, '_');
  await downloadWorkbook(wb, `Control_Participacion_${safeName}.xlsx`);
}
