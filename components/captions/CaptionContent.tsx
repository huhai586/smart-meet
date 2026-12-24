import React, { useEffect, useMemo, useRef } from "react"
import Empty from 'antd/es/empty';
import ArrowDownOutlined from '@ant-design/icons/es/icons/ArrowDownOutlined';
import EmptyIllustration, { EmptyKind } from '~components/common/EmptyIllustration';
import CaptionList from './captionList';
import type { Dayjs } from 'dayjs';
import type { Transcript } from '../../hooks/useTranscripts';
import useAutoScroll from "~hooks/useScroll"
import useHighLightWords from '~hooks/useHighLightWords';
import { useVocabLookupSet } from '~hooks/useVocab';
import { useI18n } from '../../utils/i18n';
import { useCaptionIntrinsicHeight } from './hooks/useCaptionIntrinsicHeight';
import '../../styles/empty-states.scss';

interface CaptionContentProps {
  filteredData: Transcript[];
  selectedDate?: Dayjs;
  containerRef: React.RefObject<HTMLDivElement>;
  speakerColorMap: Map<string, string>;
  /** Stop following the live caption (e.g. while a search is active, so matches stay put). */
  pauseAutoScroll?: boolean;
}

/**
 * 字幕内容区域组件
 */
const CaptionContent: React.FC<CaptionContentProps> = ({ 
  filteredData, 
  selectedDate, 
  containerRef,
  speakerColorMap,
  pauseAutoScroll = false,
}) => {
  const { t } = useI18n();
  const listRef = useRef<HTMLDivElement>(null);
  const lastItemInContainer = useRef<HTMLDivElement>(null);
  const { disableAutoScroll, resumeAutoScroll, showJumpToLatest } = useAutoScroll(containerRef.current, listRef.current, lastItemInContainer.current, filteredData);

  const [domainKeyWords, specificWords] = useHighLightWords();
  const savedWords = useVocabLookupSet();

  useEffect(() => {
    if (pauseAutoScroll) disableAutoScroll();
  }, [pauseAutoScroll, disableAutoScroll]);

  useCaptionIntrinsicHeight(containerRef, filteredData.length);

  const isNoData = filteredData.length === 0;

  // 使用useMemo包装CaptionList的渲染，减少重新渲染次数
  const memoizedCaptionList = useMemo(() => {
    return filteredData.length > 0 ? (
      <CaptionList
        listData={filteredData}
        disableAutoScroll={disableAutoScroll}
        speakerColorMap={speakerColorMap}
        domainKeyWords={domainKeyWords}
        specificWords={specificWords}
        savedWords={savedWords}
      />
    ) : (
      <Empty 
        image={<EmptyIllustration kind={EmptyKind.CAPTIONS} />}
        description={
          selectedDate
            ? t('no_messages_on_date', { date: selectedDate.format('YYYY-MM-DD') })
            : t('no_messages')
        }
      />
    );
  }, [filteredData, selectedDate, disableAutoScroll, speakerColorMap, domainKeyWords, specificWords, savedWords, t]);

  return (
    <>
      <div 
        className={`chat-container ${isNoData ? 'no-data' : ''}`} 
        ref={containerRef}
      >
        <div ref={listRef}>{memoizedCaptionList}</div>
        <div className="last-item" ref={lastItemInContainer}></div>
      </div>

      {!isNoData && (
        <button
          type="button"
          className={`jump-to-latest${showJumpToLatest ? ' visible' : ''}`}
          onClick={resumeAutoScroll}
          tabIndex={showJumpToLatest ? 0 : -1}
          aria-hidden={!showJumpToLatest}
        >
          <ArrowDownOutlined />
          {t('captions_jump_to_latest')}
        </button>
      )}
    </>
  );
};

export default CaptionContent; 