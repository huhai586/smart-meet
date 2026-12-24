import React from 'react';

/** One for all rows: toLocaleTimeString() sets up a new formatter on every call. */
const timeFormat = new Intl.DateTimeFormat([], { hour: '2-digit', minute: '2-digit' });

interface CaptionTimestampProps {
    timestamp: number;
}

const CaptionTimestamp: React.FC<CaptionTimestampProps> = ({ timestamp }) => {
    return (
        <div className="timestamp">
            {timeFormat.format(timestamp)}
        </div>
    );
};

export default CaptionTimestamp; 