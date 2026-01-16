
export interface TableSection {
  id: string;
  title: string;
  headers: string[];
  data: any[];
  date?: string;
  summary: {
    rowCount: number;
    colCount: number;
    numericColumns: string[];
  };
}

export interface ExcelData {
  id: string;
  fileName: string;
  sections: TableSection[];
  dataDate?: string;
  executionTitlePrefix?: string;
  uploadTimestamp: number;
}
