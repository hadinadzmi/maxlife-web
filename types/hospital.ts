export interface Hospital {
  hospitalId: number;
  hospitalName: string;
  createBy: string;
  updateBy: string;
  isActive: number;
  isDelete?: number;
  latitude?: number;
  longitude?: number;
}

