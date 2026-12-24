import { getConfigValue } from '~/utils/appConfig';

export const getTranslatedWords = async (): Promise<string[]> => {
  const v = await getConfigValue('translatedWords');
  return v ?? [];
};
