/**
 * Unified AI Service
 * 使用原生 SDK（openai / @google/generative-ai / @anthropic-ai/sdk）统一实现
 */
import { generateChatCompletion, type ModelConfig, type ChatMessage } from './model-factory';
import { getCurrentUILanguage } from '../../hooks/useUILanguage';
import { getTranslation } from '../i18n';
import getMeetingCaptions from '../getCaptions';
import type { Dayjs } from 'dayjs';

export interface IAIService {
  init(): void;
  isReady(): boolean;
  initConversation(mode: string, date: Dayjs): Promise<void>;
  getConversation(mode: string, date: Dayjs): Promise<ChatMessage[]>;
  clearConversation(mode: string): void;
  generateResponse(options: GenerateResponseOptions): Promise<string>;
  getServiceName(): string;
}

export interface GenerateResponseOptions {
  prompt: string;
  mode?: string;
  useContext?: boolean;
  date: Dayjs;
}

export class UnifiedAIService implements IAIService {
  /**
   * The questions and answers of each mode, without the meeting. The meeting is read again for every
   * question (see meetingPreamble), so a meeting still in progress is asked about as it stands now.
   */
  private conversations: Record<string, ChatMessage[]> = {};
  private providerId: string;
  private config: ModelConfig;
  private initialized = false;

  constructor(providerId: string, config: ModelConfig) {
    this.providerId = providerId;
    this.config = config;
  }

  init(): void {
    this.conversations = {};
    this.initialized = true;
    console.log(`AI service initialized: ${this.providerId}`);
  }

  isReady(): boolean {
    return this.initialized;
  }

  /** The opening of every conversation: the instructions and the day's captions as they are right now. */
  private async meetingPreamble(date: Dayjs): Promise<ChatMessage[]> {
    const meetingContent = await getMeetingCaptions(date);
    const langCode = (await getCurrentUILanguage()).code;
    return [
      { role: 'system', content: getTranslation('ai_system_prompt_meeting', langCode) },
      { role: 'user', content: `${getTranslation('ai_meeting_content_intro', langCode)}${JSON.stringify(meetingContent)}` },
      { role: 'assistant', content: getTranslation('ai_meeting_assistant_ready', langCode) },
    ];
  }

  /** Starts the mode over: no earlier questions. */
  async initConversation(mode: string, _date: Dayjs): Promise<void> {
    if (!this.isReady()) return;
    this.conversations[mode] = [];
    console.log(`Conversation for ${mode} initialized (${this.providerId})`);
  }

  /** The conversation as it would be sent now: the latest captions of the day, then the earlier questions. */
  async getConversation(mode: string, date: Dayjs): Promise<ChatMessage[]> {
    return [...(await this.meetingPreamble(date)), ...(this.conversations[mode] ?? [])];
  }

  clearConversation(mode: string): void {
    delete this.conversations[mode];
  }

  async generateResponse(options: GenerateResponseOptions): Promise<string> {
    const { prompt, mode, useContext, date } = options;

    if (!this.isReady()) {
      throw new Error(`${this.providerId} AI service not ready`);
    }

    if (useContext && mode) {
      const question: ChatMessage = { role: 'user', content: prompt };
      const conversation = [...(await this.getConversation(mode, date)), question];

      try {
        const text = await generateChatCompletion(this.providerId, this.config, conversation);
        // Kept only once answered, so a failed question is not sent again with the next one.
        this.conversations[mode] = [...(this.conversations[mode] ?? []), question, { role: 'assistant', content: text }];
        return text;
      } catch (error) {
        console.error(`Error with ${this.providerId} conversation:`, error);
        throw error;
      }
    }

    // 无上下文模式
    return generateChatCompletion(this.providerId, this.config, [
      { role: 'system', content: 'You are a helpful assistant.' },
      { role: 'user', content: prompt },
    ]);
  }

  getServiceName(): string {
    return this.providerId;
  }
}
