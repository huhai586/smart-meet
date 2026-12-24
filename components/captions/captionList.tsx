import React from 'react';
import './captions.scss';
import type {Transcript} from "../../hooks/useTranscripts";
import Caption from "./caption";

type CaptionListProps = {
    listData: Transcript[];
    disableAutoScroll: () => void;
    speakerColorMap: Map<string, string>;
    domainKeyWords: string[];
    specificWords: string[];
    savedWords: Set<string>;
};

const CaptionList = (props: CaptionListProps) => {
  // 只在开发环境打印日志
  if (process.env.NODE_ENV === 'development') {
    console.log('CaptionList renders', props.listData.length);
  }
  
  return (
      <React.Fragment>
            {props.listData.map((item: Transcript) => (
              <Caption
                key={item.session}
                data={item}
                disableAutoScroll={props.disableAutoScroll}
                color={props.speakerColorMap.get(item.activeSpeaker) ?? '#6E6E73'}
                domainKeyWords={props.domainKeyWords}
                specificWords={props.specificWords}
                savedWords={props.savedWords}
              />
          ))}
      </React.Fragment>
  );
};

export default CaptionList;
