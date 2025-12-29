
const moment = require('moment-timezone');

const TIMEZONE = 'Asia/Kolkata';

const getCurrentTime = () => {
    return moment().tz(TIMEZONE);
};

const isWithinTimeWindow = (startTime, endTime) => {
    const now = getCurrentTime();
    const currentTime = now.format('HH:mm:ss');
    
    return currentTime >= startTime && currentTime <= endTime;
};

const addHoursToNow = (hours) => {
    return getCurrentTime().add(hours, 'hours').toDate();
};

const formatDateTime = (date) => {
    return moment(date).tz(TIMEZONE).format('YYYY-MM-DD HH:mm:ss');
};

module.exports = {
    getCurrentTime,
    isWithinTimeWindow,
    addHoursToNow,
    formatDateTime
};
