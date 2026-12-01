import { describe, expect, it } from 'vitest';
import { googleMeetLink } from './google-meet-link';

describe('googleMeetLink', () => {
    it('takes the Meet link of the event', () => {
        expect(googleMeetLink({ hangoutLink: 'https://meet.google.com/abc-defg-hij' })).toBe('https://meet.google.com/abc-defg-hij');
    });

    it('finds Meet among the video entry points', () => {
        const event = {
            conferenceData: {
                entryPoints: [
                    { entryPointType: 'phone', uri: 'tel:+1-555-0100' },
                    { entryPointType: 'video', uri: 'https://meet.google.com/abc-defg-hij' },
                ],
            },
        };
        expect(googleMeetLink(event)).toBe('https://meet.google.com/abc-defg-hij');
    });

    it('gives nothing for a call on another service', () => {
        const zoom = { conferenceData: { entryPoints: [{ entryPointType: 'video', uri: 'https://us02web.zoom.us/j/123456789' }] } };
        expect(googleMeetLink(zoom)).toBeNull();
    });

    it('gives nothing for an event without a call, or a Meet page that is not a room', () => {
        expect(googleMeetLink({})).toBeNull();
        expect(googleMeetLink({ hangoutLink: 'https://meet.google.com/landing' })).toBeNull();
    });
});
