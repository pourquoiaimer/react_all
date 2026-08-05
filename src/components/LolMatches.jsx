import React, { useState, useEffect, useMemo } from 'react';

// --- Constants ---
const SCHEDULE_URL = import.meta.env.DEV
    ? 'https://api.pandascore.co/lol/matches/upcoming?page=1&per_page=50'
    : '/lol-schedule.json';
const PANDA_API_KEY = 'P-uIB26HrCDdiZZUtTorxZoRRC9AeskxtplRV083QwHXZRdDWmE';

// International leagues (hardcoded for filtering)
const INTERNATIONAL_LEAGUES = ['MSI', 'Worlds', 'First Stand'];

const DEFAULT_LOL_ICON = 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/League_of_Legends_2019_vector.svg/1200px-League_of_Legends_2019_vector.svg.png';

// --- Reusable Child Component for Robust Image Handling ---
const TeamImage = ({ src, alt, style }) => {
    const getSecureUrl = (url) => {
        if (typeof url === 'string') {
            return url.replace('http://', 'https://');
        }
        return url;
    }

    const [imgSrc, setImgSrc] = useState(getSecureUrl(src));

    useEffect(() => {
        setImgSrc(getSecureUrl(src));
    }, [src]);

    const handleError = () => {
        setImgSrc(DEFAULT_LOL_ICON);
    };

    return <img src={imgSrc} alt={alt} style={style} onError={handleError} />;
};


// --- Main Component ---
const LolMatches = () => {
    // --- States ---
    const [allMatches, setAllMatches] = useState([]);
    const [selectedLeague, setSelectedLeague] = useState('All');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [availableLeagues, setAvailableLeagues] = useState([]);

    // --- Data Fetching ---
    useEffect(() => {
        const fetchMatches = async () => {
            setLoading(true);
            try {
                const headers = import.meta.env.DEV
                    ? { 'Authorization': `Bearer ${PANDA_API_KEY}` }
                    : {};
                const response = await fetch(SCHEDULE_URL, { headers });
                if (!response.ok) throw new Error(`API 請求失敗 (${response.status})，請檢查網路`);
                
                const data = await response.json();
                if (!Array.isArray(data)) throw new Error('API 回傳格式異常');

                const now = new Date();

                // Filter for future matches
                const filtered = data.filter(match => {
                    const matchTime = new Date(match.begin_at);
                    return matchTime >= now;
                });
                
                // Extract unique league names dynamically
                const leagues = [...new Set(filtered.map(m => m.league?.name).filter(Boolean))];
                setAvailableLeagues(leagues.sort());

                setAllMatches(filtered);
            } catch (err) {
                console.error(err);
                setError(err);
            } finally {
                setLoading(false);
            }
        };
        fetchMatches();
    }, []);

    // --- Memoized Computations for Performance ---
    const displayMatches = useMemo(() => {
        switch (selectedLeague) {
            case 'All':
                return allMatches;
            case 'International':
                return allMatches.filter(m => INTERNATIONAL_LEAGUES.includes(m.league?.name));
            default:
                return allMatches.filter(m => m.league?.name === selectedLeague);
        }
    }, [allMatches, selectedLeague]);

    // --- Build selector options dynamically ---
    const selectorOptions = ['All', 'International', ...availableLeagues];

    // --- Render Logic ---
    if (loading) return <div style={styles.message}>載入賽程中...</div>;
    if (error) return <div style={styles.message}>{error.message}</div>;

    return (
        <div style={styles.container}>
            <h2 style={styles.title}>LoL 主要賽事</h2>

            <div style={styles.controlsContainer}>
                {/* League Selector */}
                <select value={selectedLeague} onChange={(e) => setSelectedLeague(e.target.value)} style={styles.select}>
                    {selectorOptions.map(league => {
                        let optionText;
                        if (league === 'All') {
                            optionText = '所有賽區';
                        } else if (league === 'International') {
                            optionText = '國際賽事';
                        } else {
                            optionText = league;
                        }
                        return <option key={league} value={league}>{optionText}</option>
                    })}
                </select>
            </div>

            {displayMatches.length > 0 ? (
                <div style={styles.listContainer}>
                    {displayMatches.map(match => {
                        const opponents = match.opponents || [];
                        const team1 = opponents[0]?.opponent || {};
                        const team2 = opponents[1]?.opponent || {};

                        let matchState;
                        if (match.status === 'finished') {
                            const results = match.results || [];
                            const s1 = results.find(r => r.team_id === team1.id)?.score ?? '-';
                            const s2 = results.find(r => r.team_id === team2.id)?.score ?? '-';
                            matchState = (
                                <div style={styles.scoreBox}>
                                    <span>{s1}</span>
                                    <span>-</span>
                                    <span>{s2}</span>
                                </div>
                            );
                        } else if (match.status === 'running') {
                            matchState = <div style={styles.inProgress}>比賽中</div>;
                        } else {
                            matchState = <div style={styles.vs}>VS</div>;
                        }

                        const matchDate = new Date(match.begin_at);
                        const dateStr = isNaN(matchDate.getTime()) 
                            ? '--/--' 
                            : matchDate.toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric' });
                        const timeStr = isNaN(matchDate.getTime()) 
                            ? '--:--' 
                            : matchDate.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });

                        return (
                            <div key={match.id} style={styles.matchCard}>
                                <div style={styles.timeInfo}>
                                    <div style={styles.date}>{dateStr}</div>
                                    <div style={styles.time}>{timeStr}</div>
                                    <span style={styles.leagueBadge}>{match.league?.name || '未知'}</span>
                                </div>

                                <div style={styles.matchup}>
                                    <div style={{...styles.team, justifyContent: 'flex-end'}}>
                                        <span style={styles.teamName}>{team1.acronym || team1.name || 'T1'}</span>
                                        <TeamImage src={team1.image_url} alt={team1.acronym || 'team1'} style={styles.teamLogo} />
                                    </div>
                                    {matchState}
                                    <div style={{...styles.team, justifyContent: 'flex-start'}}>
                                        <TeamImage src={team2.image_url} alt={team2.acronym || 'team2'} style={styles.teamLogo} />
                                        <span style={styles.teamName}>{team2.acronym || team2.name || 'T2'}</span>
                                    </div>
                                </div>
                                
                                <div style={styles.metaInfo}>
                                    <div style={styles.boTag}>BO{match.number_of_games || '?'}</div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div style={styles.message}>目前沒有即將到來的賽事。</div>
            )}
        </div>
    );
};

// --- Styles ---
const styles = {
    container: {
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        maxWidth: '800px',
        margin: '0 auto',
        padding: '20px',
        backgroundColor: '#f9f9f9',
        minHeight: '100vh'
    },
    title: {
        textAlign: 'center',
        color: '#333',
        marginBottom: '20px'
    },
    message: {
        textAlign: 'center',
        padding: '40px',
        color: '#666',
        fontSize: '1.2rem'
    },
    controlsContainer: {
        marginBottom: '25px',
    },
    select: {
        width: '100%',
        padding: '12px 15px',
        fontSize: '16px',
        borderRadius: '8px',
        border: '1px solid #ddd',
        backgroundColor: '#fff',
        cursor: 'pointer',
        textAlign: 'center',
        appearance: 'none',
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='%23333'%3E%3Cpath d='M8 11.207l-4.6-4.6L4.807 5.2 8 8.393 11.193 5.2l1.414 1.407z'/%3E%3C/svg%3E")`,
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'right 1rem center',
        backgroundSize: '1em',
    },
    listContainer: { display: 'flex', flexDirection: 'column', gap: '12px' },
    matchCard: {
        display: 'grid',
        gridTemplateColumns: '100px 1fr 60px',
        alignItems: 'center',
        backgroundColor: '#fff',
        padding: '15px',
        borderRadius: '12px',
        boxShadow: '0 2px 5px rgba(0,0,0,0.05)'
    },
    timeInfo: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' },
    date: { fontSize: '12px', color: '#888' },
    time: { fontSize: '16px', fontWeight: 'bold', color: '#333' },
    leagueBadge: { fontSize: '10px', padding: '2px 6px', backgroundColor: '#eee', borderRadius: '4px', color: '#555', fontWeight: 600 },
    matchup: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0px' },
    team: { display: 'flex', alignItems: 'center', gap: '10px', width: '140px' },
    teamName: { fontWeight: 'bold', fontSize: '16px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
    teamLogo: { width: '36px', height: '36px', objectFit: 'contain', backgroundColor: '#f0f0f0', borderRadius: '50%' },
    scoreBox: { display: 'flex', gap: '8px', fontWeight: 'bold', fontSize: '18px', color: '#333', width: '80px', justifyContent: 'center', alignItems: 'center' },
    inProgress: { color: '#d93025', fontWeight: 'bold', fontSize: '16px', width: '80px', textAlign: 'center' },
    vs: { color: '#999', fontSize: '12px', fontWeight: 'bold', width: '80px', textAlign: 'center' },
    metaInfo: { display: 'flex', justifyContent: 'flex-end' },
    boTag: { fontSize: '12px', color: '#0070f3', fontWeight: 'bold', border: '1px solid #0070f3', padding: '3px 7px', borderRadius: '4px' }
};

export default LolMatches;
