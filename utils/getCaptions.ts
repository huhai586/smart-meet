import { Dayjs } from 'dayjs';
import { transcriptReader } from '~shared/transcripts/transcript-reader';
import type { Transcript } from '~shared/transcripts/types';

const getMeetingCaptions = (selectedDate: Dayjs): Promise<Transcript[]> => transcriptReader.getDay(selectedDate);

export default getMeetingCaptions;
