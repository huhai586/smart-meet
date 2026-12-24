import { useState, useEffect, useMemo, useCallback } from 'react';
import { filterTranscripts, meetingNamesOf, speakersOf } from '../filterUtils';
import type { Transcript } from '../../../hooks/useTranscripts';

/** The same array as long as its items are: captions change several times a second, these lists hardly ever. */
const useStableList = (list: string[]): string[] => {
  const key = JSON.stringify(list);
  return useMemo(() => JSON.parse(key), [key]);
};

/**
 * 处理字幕过滤的自定义Hook
 * @param transcripts - the lines of the selected day
 */
export const useFilter = (transcripts: Transcript[]) => {
  const [filterSpeaker, setFilterSpeakers] = useState<string[]>([]);
  const [selectedMeeting, setSelectedMeeting] = useState('');

  const speakers = useStableList(useMemo(() => speakersOf(transcripts), [transcripts]));
  const meetingNames = useStableList(useMemo(() => meetingNamesOf(transcripts), [transcripts]));

  // 优化：使用useCallback包装toggleSpeaker和toggleMeeting函数
  const toggleSpeaker = useCallback((speaker: string) => {
    setFilterSpeakers(prev => {
      if (prev.includes(speaker)) {
        return prev.filter(s => s !== speaker);
      } else {
        return [...prev, speaker];
      }
    });
  }, []);

  const toggleMeeting = useCallback((meetingName: string) => {
    setSelectedMeeting(prev => prev === meetingName ? '' : meetingName);
  }, []);

  // Another day has other speakers and meetings: drop the choices it does not have
  useEffect(() => {
    setFilterSpeakers(prev => prev.filter(speaker => speakers.includes(speaker)));
  }, [speakers]);

  useEffect(() => {
    setSelectedMeeting(prev => meetingNames.includes(prev) ? prev : '');
  }, [meetingNames]);

  const filteredData = useMemo(
    () => filterTranscripts(transcripts, filterSpeaker, selectedMeeting),
    [transcripts, filterSpeaker, selectedMeeting]
  );

  return {
    speakers,
    filterSpeaker,
    meetingNames,
    selectedMeeting,
    filteredData,
    toggleSpeaker,
    toggleMeeting
  };
};
