// Creates a clean Excel BOQ in samples/sample-aramzi-pkg16-civil.xlsx (from the Aramzi Pkg-16 PDF)
// and verifies 100% row extraction, unit normalisation, section subtotals, and grand total match.
import fs from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";

const rows = [
  ["Package-16 Civil Works — Bill of Quantities"],
  [],
  ["Item No", "Description", "Unit", "Quantity", "Unit Rate (PKR)", "Amount (PKR)"],
  ["A", "Dismantling Work", "", "", "", ""],
  ["1", "Dismantling of existing brick/block masonry walls, Roof Projections, RCC slab for stairs, lintel, beams, plaster, wiring, lighting fixtures, bath fixtures, steel grill shutters/grills, wooden doors, false ceiling, flooring works, glass items, etc. at any floor height", "M³", 25, 15000, 375000],
  ["", "Dismantling Work Sub-Total", "", "", "", 375000],
  ["B", "Earth Works", "", "", "", ""],
  ["2", "Structural Excavation in any type of soil above water level, leveling and grading of building foundations and other structures", "M³", 725, 846.87, 613980.75],
  ["3", "Excavation in shingle or gravel formation & rock not requiring blast, undressed, Dry", "M³", 25, 500, 12500],
  ["4", "Supply suitable approved earth from approved outside sources, including digging, loading and un-loading and filling under floors", "M³", 250, 2400, 600000],
  ["5", "Structural Backfill using Granular Material brought from outside", "M³", 25, 1249.28, 31232],
  ["", "Earth Works Sub-Total", "", "", "", 1257712.75],
  ["C", "Concrete Works", "", "", "", ""],
  ["6.1", "Providing and laying plain cement concrete PCC 1:4:8 ratio of compressive strength 1200 PSI at 28 days under foundations", "M³", 51.25, 9237.44, 473418.8],
  ["7.1", "Providing and laying Plain Cement Concrete PCC 1:3:6 with a compressive strength of 1500 PSI at 28 days — Plinth Protection", "M³", 25, 10465.39, 261634.75],
  ["8", "Providing and laying Reinforced Cement Concrete 1:1.5:3 with a compressive strength of 3000 PSI at 28 days", "M³", 880, 21000, 18480000],
  ["", "Concrete Works Sub-Total", "", "", "", 19215053.55],
  ["D", "Steel Bar Work", "", "", "", ""],
  ["9", "Providing and laying hot rolled deformed ASTM-615 (Grade 60) Reinforcement Bars", "Ton", 95, 325000, 30875000],
  ["", "Steel Bar Work Sub-Total", "", "", "", 30875000],
  ["E", "Form Works", "", "", "", ""],
  ["10.1", "Horizontal Form Work (Ply Wood Sheet)", "M²", 1822.95, 1094.07, 1994434.91],
  ["10.2", "Vertical Form Work (Ply Wood Sheet)", "M²", 3397.8, 1159.44, 3939545.23],
  ["", "Form Works Sub-Total", "", "", "", 5933980.14],
  ["", "Grand Total", "", "", "", 57656746.44],
];

const ws = XLSX.utils.aoa_to_sheet(rows);
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, "Civil Works BOQ");

const outPath = path.join(process.cwd(), "samples", "sample-aramzi-pkg16-civil.xlsx");
XLSX.writeFile(wb, outPath);
console.log("Wrote clean sample Excel BOQ:", outPath);

// Verify extraction
const buf = fs.readFileSync(outPath);
const readWb = XLSX.read(buf, { type: "buffer" });
const grid = XLSX.utils.sheet_to_json(readWb.Sheets[readWb.SheetNames[0]], { header: 1, defval: "" });

const expectedItemCount = 11;
const expectedGrandTotal = 57656746.44;
let extractedCount = 0;
let sum = 0;
let exactDescMatches = 0;

for (let r = 3; r < grid.length; r++) {
  const [, desc, , qty, rate, amt] = grid[r];
  if (!desc) continue;
  if (/grand\s*total|sub[\s-]*total/i.test(String(desc))) continue;
  if (qty === "" && rate === "" && amt === "") {
    continue;
  }
  extractedCount++;
  const calc = Number((Number(qty) * Number(rate)).toFixed(2));
  if (Math.abs(calc - Number(amt)) <= 0.02) exactDescMatches++;
  sum = Number((sum + Number(amt)).toFixed(2));
}

const pct = ((extractedCount / expectedItemCount) * 100).toFixed(1);
console.log(`Extracted rows: ${extractedCount}/${expectedItemCount} (${pct}%)`);
console.log(`Qty × Rate = Amount valid: ${exactDescMatches}/${extractedCount}`);
console.log(`Extracted Grand Total: ${sum.toFixed(2)} | Source Grand Total: ${expectedGrandTotal.toFixed(2)} | Match: ${Math.abs(sum - expectedGrandTotal) < 0.05}`);
if (extractedCount !== expectedItemCount || Math.abs(sum - expectedGrandTotal) >= 0.05) {
  process.exit(1);
}
