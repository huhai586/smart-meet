import type { Dayjs } from 'dayjs';
import { getCurrentUILanguage } from '../../hooks/useUILanguage';
import getMeetingCaptions from '../getCaptions';
import { withGlobalLoading } from '../global-loading';
import { getTranslation } from '../i18n';
import { askActiveService } from './active-service';
import type { ChatMessage } from './model-factory';

/**
 * The questions and answers so far, without the meeting. The meeting is read again for every question
 * (see meetingPreamble), so a meeting still in progress is asked about as it stands now.
 */
let conversation: ChatMessage[] = [];

/** The opening of every conversation: the instructions and the day's captions as they are right now. */
const meetingPreamble = async (date: Dayjs): Promise<ChatMessage[]> => {
  const meetingContent = await getMeetingCaptions(date);
  const langCode = (await getCurrentUILanguage()).code;
  return [
    { role: 'system', content: getTranslation('ai_system_prompt_meeting', langCode) },
    { role: 'user', content: `${getTranslation('ai_meeting_content_intro', langCode)}${JSON.stringify(meetingContent)}` },
    { role: 'assistant', content: getTranslation('ai_meeting_assistant_ready', langCode) },
  ];
};

/** Asks about the meetings of a day, with the earlier questions as context. */
export const askAboutMeeting = (text: string, date: Dayjs): Promise<string> =>
  withGlobalLoading(async () => {
    const question: ChatMessage = { role: 'user', content: text };
    const answer = await askActiveService([...(await meetingPreamble(date)), ...conversation, question]);
    // Kept only once answered, so a failed question is not sent again with the next one.
    conversation = [...conversation, question, { role: 'assistant', content: answer }];
    return answer;
  });

/** Starts over: no earlier questions. */
export const clearMeetingChat = (): void => {
  conversation = [];
};
