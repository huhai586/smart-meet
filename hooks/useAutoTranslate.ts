import useConfigField from './useConfigField';

/** 管理自动翻译开关的Hook */
export const useAutoTranslate = () => useConfigField('autoTranslateEnabled', false);

export default useAutoTranslate;
