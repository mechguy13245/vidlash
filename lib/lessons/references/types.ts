export type ReferenceLesson = {
  title: string;
  subjects: string;
  questions: string[];
  sources: string[];
  scenes: [heading: string, short: string, long: string, visual: string][];
};
