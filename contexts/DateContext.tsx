import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import dayjs from 'dayjs';

interface DateContextType {
    selectedDate: dayjs.Dayjs;
    setSelectedDate: (date: dayjs.Dayjs | null) => void;
}

const DateContext = createContext<DateContextType>({
    selectedDate: dayjs(),
    setSelectedDate: () => {},
});

export const DateProvider = ({ children }) => {
    const [selectedDate, setSelectedDateState] = useState(dayjs());

    const setSelectedDate = useCallback((date: dayjs.Dayjs | null) => {
        setSelectedDateState(date || dayjs());
    }, []);

    useEffect(() => {
        const handleMessage = (message) => {
            if (message.action === 'jump-to-date' && message.date) {
                const newDate = dayjs(Number(message.date));
                setSelectedDate(newDate);
            }
            if (message.action === 'open-summary' && message.date) {
                const newDate = dayjs(Number(message.date));
                setSelectedDate(newDate);
            }
        };
        chrome.runtime.onMessage.addListener(handleMessage);
        return () => {
            chrome.runtime.onMessage.removeListener(handleMessage);
        };
    }, [setSelectedDate]);

    return (
        <DateContext.Provider value={{ selectedDate, setSelectedDate }}>
            {children}
        </DateContext.Provider>
    );
};

export const useDateContext = () => useContext(DateContext);
