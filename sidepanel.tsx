import React, { useEffect, useState } from "react";
import ConfigProvider from "antd/es/config-provider";
import message from "antd/es/message";
import Tabs from "antd/es/tabs";
import theme from "antd/es/theme";
import BookOutlined from '@ant-design/icons/es/icons/BookOutlined';
import SettingOutlined from '@ant-design/icons/es/icons/SettingOutlined';
import './utils/dayjs-config'; // Import global dayjs configuration
import { useDarkMode } from './hooks/useDarkMode';
import useLoading from './hooks/useLoading';
import Captions from "./components/captions/captions";
import Words from "./components/words/words";
import { DateProvider, useDateContext } from './contexts/DateContext';
import GlobalDatePicker from './components/common/GlobalDatePicker';
import { CaptionsTabIcon, SparklesTabIcon, TranslationTabIcon } from './components/common/TabIcons';
import Loading from './components/common/Loading';
import ErrorBoundary from './components/common/ErrorBoundary';
import useI18n from './utils/i18n';
import initAIService from './utils/initAIService';
import Summary from './components/summary/summary';
import Longman3000 from "./components/longman/Longman3000";
import aiServiceManager from './utils/ai';
import { getAllAIServiceConfigs } from './utils/getAI';
import googleAITools from './utils/google-AI';
import { getConfigValue, setConfigValue, onConfigChanged } from './utils/appConfig';
import dayjs from 'dayjs';
import { OptionsRoute, openOptions } from './utils/options-routes';

import './styles/sidepanel.scss';
import './styles/theme-vars.scss';

/** Reads sidepanelPendingNav from storage on mount and navigates accordingly. */
const PendingNavHandler: React.FC<{ setCurrent: (tab: string) => void }> = ({ setCurrent }) => {
    const { setSelectedDate } = useDateContext();
    useEffect(() => {
        chrome.storage.local.get(['sidepanelPendingNav'], (result) => {
            const nav = result.sidepanelPendingNav;
            if (!nav) return;
            chrome.storage.local.remove('sidepanelPendingNav');
            if (nav.tab) setCurrent(nav.tab);
            if (nav.date) setSelectedDate(dayjs(Number(nav.date)));
        });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return null;
};

interface CustomErrorEvent extends Event {
    detail: {
        error: {
            errorDetails?: Array<{ message: string }>;
            message?: string;
        };
    };
}

const SIDEPANEL_ACCENT = { light: '#1a73e8', dark: '#5b9cf5' };

/** Where the settings button leads from each tab: the page that holds what that tab is about. */
const SETTINGS_ROUTE_FOR_TAB: Record<string, OptionsRoute> = {
    captions: OptionsRoute.TRANSLATION,
    summary: OptionsRoute.AI_TRANSLATION,
    words: OptionsRoute.VOCABULARY,
    longman: OptionsRoute.INTERFACE,
};

const SidePanel = () => {
    const { isDark } = useDarkMode();
    const [messageApi] = message.useMessage();
    const [current, setCurrent] = useState('captions');
    const [loading] = useLoading();
    const { t } = useI18n();
    const [_activeService, setActiveService] = useState<string>('');
    const [extensionDisabled, setExtensionDisabled] = useState(false);
    const [disabledBannerDismissed, setDisabledBannerDismissed] = useState(false);
    const [visibility, setVisibility] = useState({
        captions: true,
        summary: true,
        translation: true,
        longman: false
    });

    // Load isExtensionDisabled and watch for changes
    useEffect(() => {
        getConfigValue('isExtensionDisabled').then((v) => {
            setExtensionDisabled(!!v);
        });
        const unsubscribe = onConfigChanged((changes) => {
            if ('isExtensionDisabled' in changes) {
                setExtensionDisabled(!!(changes.isExtensionDisabled as { value: boolean }).value);
                setDisabledBannerDismissed(false);
            }
        });
        return unsubscribe;
    }, []);

    const handleEnableExtension = () => {
        setConfigValue('isExtensionDisabled', false);
        setExtensionDisabled(false);
        setDisabledBannerDismissed(true);
    };

    // 加载可见性设置
    useEffect(() => {
        getConfigValue('sidepanelVisibility').then((v) => {
            if (v) setVisibility(v);
        });

        // 监听可见性设置变化
        const unsubscribe = onConfigChanged((changes) => {
            if (changes.sidepanelVisibility) {
                setVisibility((changes.sidepanelVisibility as { value: typeof visibility }).value);
            }
        });
        return unsubscribe;
    }, []);

    // 当可见性变化时，确保当前标签页是可见的
    useEffect(() => {
        const allItems = [
            { key: 'captions', visible: visibility.captions },
            { key: 'summary', visible: visibility.summary },
            { key: 'words', visible: visibility.translation },
            { key: 'longman', visible: visibility.longman }
        ];

        const visibleItems = allItems.filter(item => item.visible);
        const currentTabVisible = allItems.find(item => item.key === current)?.visible;

        // 如果当前标签页不可见，切换到第一个可见的标签页
        if (!currentTabVisible && visibleItems.length > 0) {
            setCurrent(visibleItems[0].key);
        }
    }, [visibility, current]);

    const onTabClick = (key: string) => {
        setCurrent(key);
    };

    // 初始化和重新加载 AI 服务
    const loadAIService = async () => {
        try {
            // 先获取当前活动的服务
            const aisConfig = await getAllAIServiceConfigs();
            console.log('Active AI service from storage:', aisConfig.active);
            setActiveService(aisConfig.active || 'gemini');

            // 初始化 AI 服务
            await initAIService();

            // 重新初始化 googleAITools
            await googleAITools.reinit();

            // 检查初始化后的当前服务类型是否与存储中的匹配
            const currentServiceType = aiServiceManager.getCurrentServiceType();
            console.log('Current AI service after initialization:', currentServiceType);

            if (currentServiceType !== aisConfig.active) {
                console.warn(`Service mismatch! Storage: ${aisConfig.active}, Current: ${currentServiceType}`);
                if (aisConfig.active && aiServiceManager.isServiceInitialized(aisConfig.active)) {
                    // 强制设置为存储中的活动服务
                    aiServiceManager.setCurrentServiceType(aisConfig.active);
                    console.log(`Forced service type to: ${aisConfig.active}`);
                }
            }
        } catch (error) {
            console.error('Failed to initialize AI service:', error);
        }
    };

    useEffect(() => {
        // 初始化AI服务
        loadAIService();

        const updateApiKey = (request) => {
            if (request.type === 'apiKeyUpdated') {
                console.log('Received apiKeyUpdated message, reloading AI service');
                // 重新初始化AI服务
                loadAIService();
            }
        }
        chrome.runtime.onMessage.addListener(updateApiKey);
        return () => {
            chrome.runtime.onMessage.removeListener(updateApiKey);
        }
    }, []);

    useEffect(() => {
        const handleMessage = (message) => {
            if (message.action === 'jump-to-date') {
                console.log('SidePanel: Switching to captions tab');
                setCurrent('captions');
            }
            if (message.action === 'open-summary') {
                console.log('SidePanel: Switching to summary tab');
                setCurrent('summary');
            }
        };

        chrome.runtime.onMessage.addListener(handleMessage);
        return () => {
            chrome.runtime.onMessage.removeListener(handleMessage);
        };
    }, [setCurrent]);

    useEffect(() => {
        window.addEventListener('ajax-error', (e: CustomErrorEvent) => {
            const errorMsg = e.detail.error;
            console.log('ajax-error', errorMsg);
            // 直接显示原始错误信息
            let message = '';
            try {
                message = errorMsg.errorDetails?.[1]?.message || errorMsg.message || 'Unknown error occurred';
            } catch {
                console.log({ errorMsg })
                message = 'Unknown error occurred';
            }
            messageApi.open({
                type: 'error',
                content: message,
            });
        });
    }, [messageApi]);

    const allItems = [
        {
            label: t('captions'),
            key: 'captions',
            icon: <CaptionsTabIcon />,
            children: (<ErrorBoundary><Captions /></ErrorBoundary>),
            visible: visibility.captions
        },
        {
            label: t('sidepanel_summary'),
            key: 'summary',
            icon: <SparklesTabIcon />,
            children: <ErrorBoundary><Summary /></ErrorBoundary>,
            visible: visibility.summary
        },
        {
            label: t('translation_records'),
            key: 'words',
            icon: <TranslationTabIcon />,
            children: <ErrorBoundary><Words currentTab={current} /></ErrorBoundary>,
            visible: visibility.translation
        },
        {
            label: t('longman_3000'),
            key: 'longman',
            icon: <BookOutlined />,
            children: <ErrorBoundary><Longman3000 /></ErrorBoundary>,
            visible: visibility.longman
        },
    ];

    // 只显示可见的标签页
    const items = allItems.filter(item => item.visible);


    return (
        <ConfigProvider theme={{
            algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
            token: { colorPrimary: isDark ? SIDEPANEL_ACCENT.dark : SIDEPANEL_ACCENT.light },
            components: {
                // Flat, like the rest of the Apple-style UI: no resting shadows on buttons.
                Button: { defaultShadow: 'none', primaryShadow: 'none', dangerShadow: 'none' },
                Tabs: {
                    horizontalItemGutter: 20,
                    horizontalItemPadding: '14px 0',
                    horizontalMargin: 0,
                    titleFontSize: 13.5,
                    itemColor: 'var(--opt-text-secondary)',
                    itemHoverColor: 'var(--opt-text-tertiary)',
                    inkBarColor: isDark ? SIDEPANEL_ACCENT.dark : SIDEPANEL_ACCENT.light,
                },
            },
        }}>
        <DateProvider>
            <PendingNavHandler setCurrent={setCurrent} />
            <div className={'side-panel'}>
                <Loading spinning={loading} />
                {extensionDisabled && !disabledBannerDismissed && (
                    <div className="sp-disabled-banner">
                        <div className="sp-disabled-banner__card">
                            <div className="sp-disabled-banner__icon">⚠️</div>
                            <div className="sp-disabled-banner__body">
                                <p className="sp-disabled-banner__title">{t('sidepanel_disabled_title')}</p>
                                <p className="sp-disabled-banner__desc">{t('sidepanel_disabled_desc')}</p>
                                <div className="sp-disabled-banner__actions">
                                    <button className="sp-disabled-banner__btn sp-disabled-banner__btn--primary" onClick={handleEnableExtension}>
                                        {t('sidepanel_disabled_enable')}
                                    </button>
                                    <button className="sp-disabled-banner__btn sp-disabled-banner__btn--secondary" onClick={() => setDisabledBannerDismissed(true)}>
                                        {t('sidepanel_disabled_ignore')}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
                <Tabs
                    items={items}
                    onChange={onTabClick}
                    activeKey={current}
                    tabBarExtraContent={
                        <div className="sp-bar-extra">
                            <GlobalDatePicker />
                            <button
                                type="button"
                                className="sp-settings-btn"
                                onClick={() => openOptions(SETTINGS_ROUTE_FOR_TAB[current] ?? OptionsRoute.GENERAL)}
                                title={t('sidepanel_open_settings')}
                                aria-label={t('sidepanel_open_settings')}
                            >
                                <SettingOutlined />
                            </button>
                        </div>
                    }
                />
            </div>
        </DateProvider>
        </ConfigProvider>
    );
};

export default SidePanel;
