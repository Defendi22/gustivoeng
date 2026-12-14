import type { BriefingFields, FieldErrors } from '@/lib/briefing/schema';

export interface SectorOption {
  id: string;
  title: string;
  areas: string;
}

export interface ServiceOption {
  id: string;
  title: string;
  short: string;
  sectors: string[];
}

export type FileStatus = 'uploading' | 'done' | 'dev' | 'error';

export interface FileItem {
  id: number;
  file: File;
  name: string;
  size: number;
  status: FileStatus;
  /** 0 a 1 */
  progress: number;
  key?: string;
  error?: string;
}

export interface StepProps {
  fields: BriefingFields;
  errors: FieldErrors;
  set: <K extends keyof BriefingFields>(key: K, value: BriefingFields[K]) => void;
  headingId: string;
}
