import { useEffect, useState } from 'react';
import { onConfigChanged } from '~/utils/appConfig';
import { getDomainTags, getSpecificTags } from '../utils/common';

const useHighLightWords = (): [domainKeyWords: string[], specificWords: string[]] => {
    const [domainKeyWords, setDomainKeyWords] = useState<string[]>([]);
    const [specificWords, setSpecificWords] = useState<string[]>([]);

    useEffect(() => {
        const addDomainKeyWords = (words: string[]) => setDomainKeyWords((prev) => [...new Set([...prev, ...words])]);

        // 没有配置时保留原来的空数组，避免整个字幕列表白白重渲染一次
        getSpecificTags().then((words) => {
            if (words.length > 0) setSpecificWords(words);
        });
        getDomainTags().then((words) => {
            if (words.length > 0) addDomainKeyWords(words);
        });

        return onConfigChanged((changes) => {
            if (changes.specificHighlightWords) setSpecificWords(changes.specificHighlightWords.value);
            if (changes.highlightWordsByDescriptions) addDomainKeyWords(changes.highlightWordsByDescriptions.value);
        });
    }, []);

    return [domainKeyWords, specificWords];
};

export default useHighLightWords;
