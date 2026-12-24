import { getConfigValue, setConfigValue, type AIServiceConfig, type AIsConfig } from '~/utils/appConfig';
import { providerRegistry } from '~/utils/ai/provider-registry';

export type { AIServiceConfig, AIsConfig };

/**
 * Get all AI service configurations. Loads the providers the user added too, so every id in them is known.
 */
export const getAllAIServiceConfigs = async (): Promise<AIsConfig> => {
    await providerRegistry.loadCustomProviders();
    const v = await getConfigValue('AIs');
    if (v && Array.isArray(v.data)) {
        return v;
    }
    return { active: '', data: [] };
};

/**
 * Save AI service configuration
 */
export const saveAIServiceConfig = async (
    serviceConfig: AIServiceConfig,
    setAsActive: boolean = false
): Promise<void> => {
    const currentConfig = await getAllAIServiceConfigs();
    const existingIndex = currentConfig.data.findIndex(
        config => config.aiName === serviceConfig.aiName
    );
    if (existingIndex >= 0) {
        currentConfig.data[existingIndex] = serviceConfig;
    } else {
        currentConfig.data.push(serviceConfig);
    }
    if (setAsActive) {
        currentConfig.active = serviceConfig.aiName;
    }
    await setConfigValue('AIs', currentConfig);
};

/**
 * Remove AI service configuration
 */
export const removeAIServiceConfig = async (aiName: string): Promise<void> => {
    const currentConfig = await getAllAIServiceConfigs();
    currentConfig.data = currentConfig.data.filter(config => config.aiName !== aiName);
    if (currentConfig.active === aiName) {
        currentConfig.active = currentConfig.data.length > 0
            ? currentConfig.data[0].aiName
            : 'google-gemini';
    }
    await setConfigValue('AIs', currentConfig);
};

/**
 * Clear active AI service (set active to empty string)
 */
export const clearActiveAIService = async (): Promise<void> => {
    const currentConfig = await getAllAIServiceConfigs();
    currentConfig.active = '';
    await setConfigValue('AIs', currentConfig);
};

/**
 * Whether the active provider can answer: it is configured and has an API key, or needs none (a local
 * server such as Ollama). An unknown provider id counts as needing a key.
 */
export const isActiveProviderUsable = (config: AIsConfig, requiresApiKey: (providerId: string) => boolean): boolean => {
    const active = config.data.find((service) => service.aiName === config.active);
    return !!active && (!!active.apiKey?.trim() || !requiresApiKey(active.aiName));
};

export const hasUsableAIProvider = async (): Promise<boolean> =>
    isActiveProviderUsable(await getAllAIServiceConfigs(), (id) => providerRegistry.getById(id)?.requiresApiKey ?? true);
