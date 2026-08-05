import React from 'react';

const BuildTimestamp = () => {
    try {
        const ts = import.meta.env.VITE_BUILD_TIMESTAMP;
        if (!ts) return null;
        const date = new Date(ts);
        const str = isNaN(date.getTime()) ? ts : date.toLocaleString('zh-TW', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
        });
        return (
            <footer style={styles.footer}>
                <span style={styles.text}>更新時間：{str}</span>
            </footer>
        );
    } catch {
        return null;
    }
};

const styles = {
    footer: {
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        textAlign: 'center',
        padding: '6px 0',
        backgroundColor: 'rgba(255,255,255,0.85)',
        borderTop: '1px solid #ddd',
        fontSize: '12px',
        color: '#888',
        zIndex: 9999,
    },
    text: {
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    },
};

export default BuildTimestamp;
