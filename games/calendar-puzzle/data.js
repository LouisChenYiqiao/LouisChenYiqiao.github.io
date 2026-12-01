// The supplied 50-cell board, with English display labels only.
export const BOARD_ROWS = [
  ["Jan", "Feb", "Mar", "Apr", "May", "Jun", null],
  ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec", null],
  ["1", "2", "3", "4", "5", "6", "7"],
  ["8", "9", "10", "11", "12", "13", "14"],
  ["15", "16", "17", "18", "19", "20", "21"],
  ["22", "23", "24", "25", "26", "27", "28"],
  ["29", "30", "31", "Sun", "Mon", "Tue", "Wed"],
  [null, null, null, null, "Thu", "Fri", "Sat"]
];
export const PIECES = [
  { id: "A", name: "Bar", color: "#F1D17C", cells: [[0,0],[1,0],[2,0],[3,0]] },
  { id: "B", name: "Small corner", color: "#99C8E7", cells: [[0,0],[1,0],[2,0],[2,1]] },
  { id: "C", name: "Small stair", color: "#AED49A", cells: [[1,0],[2,0],[0,1],[1,1]] },
  { id: "D", name: "Long corner", color: "#ECAE8D", cells: [[0,0],[0,1],[0,2],[0,3],[1,3]] },
  { id: "E", name: "Long stair", color: "#ADA6D7", cells: [[0,0],[0,1],[1,1],[1,2],[1,3]] },
  { id: "F", name: "Block", color: "#8CCDB9", cells: [[0,0],[1,0],[0,1],[1,1],[0,2]] },
  { id: "G", name: "T", color: "#F0AEC0", cells: [[0,0],[1,0],[2,0],[1,1],[1,2]] },
  { id: "H", name: "Cup", color: "#D7C69C", cells: [[0,0],[2,0],[0,1],[1,1],[2,1]] },
  { id: "I", name: "Large corner", color: "#76B5CA", cells: [[0,0],[0,1],[0,2],[1,2],[2,2]] },
  { id: "J", name: "Zigzag", color: "#CDB5DC", cells: [[2,0],[0,1],[1,1],[2,1],[0,2]] }
];
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const BOARD_CELLS = BOARD_ROWS.flatMap((row, y) => row.flatMap((label, x) => label === null ? [] : [{ x, y, label }]));
export const CELL_INDEX = new Map(BOARD_CELLS.map(({x,y}, i) => [`${x},${y}`, i]));
