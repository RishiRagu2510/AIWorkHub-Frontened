import { useState, useMemo } from 'react';
import Link from '@shared/components/PortalLink';
import { Icon } from '@shared/components/Icon';
import { useGetSkillsHeatmapQuery } from '@shared/services/api/recruitment';
import '../talentdemand.scss';

const GAP_BADGE_STYLES = {
  CRITICAL: { label: 'Critical Gap', bg: '#fee2e2', color: '#991b1b', bar: '#dc2626' },
  HIGH: { label: 'High Gap', bg: '#ffedd5', color: '#9a3412', bar: '#ea580c' },
  MEDIUM: { label: 'Medium Gap', bg: '#fef3c7', color: '#92400e', bar: '#d97706' },
  LOW: { label: 'Low / Healthy', bg: '#dcfce7', color: '#166534', bar: '#16a34a' },
};

const TREND_LABEL = {
  UP: { text: 'Surplus', color: '#15803d' },
  DOWN: { text: 'Shortage', color: '#b91c1c' },
  STABLE: { text: 'Balanced', color: '#475569' },
};

export default function SkillsHeatmap() {
  const [gapFilter, setGapFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('gapScore'); // 'gapScore' | 'demandCount' | 'benchCount' | 'skillName'

  const { data: heatmap, isLoading, isFetching, error, refetch } = useGetSkillsHeatmapQuery();

  const skills = useMemo(() => heatmap?.skills || [], [heatmap]);

  const filteredSkills = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = skills.filter((item) => {
      const matchGap = gapFilter === 'All' || item.gapLevel === gapFilter;
      const matchSearch = q === '' || (item.skillName || '').toLowerCase().includes(q);
      return matchGap && matchSearch;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'skillName') return (a.skillName || '').localeCompare(b.skillName || '');
      if (sortBy === 'demandCount') return b.demandCount - a.demandCount;
      if (sortBy === 'benchCount') return b.benchCount - a.benchCount;
      if (b.gapScore !== a.gapScore) return b.gapScore - a.gapScore;
      return b.demandCount - a.demandCount;
    });
  }, [skills, gapFilter, search, sortBy]);

  return (
    <div className="talentdemand-container">
      {/* Header */}
      <div className="tg-page-header">
        <div className="tg-title-group">
          <span className="tg-badge-tag">Workforce Intelligence</span>
          <h1>Skills Gap Heatmap</h1>
          <p>
            Required skills across open demands versus available skills on the internal bench
            {heatmap?.generatedAt && (
              <span> · Refreshed {new Date(heatmap.generatedAt).toLocaleString()}</span>
            )}
          </p>
        </div>
        <div className="tg-header-actions">
          <button
            type="button"
            className="tg-btn-outline"
            disabled={isFetching}
            onClick={() => refetch()}
          >
            {isFetching ? 'Refreshing…' : '↻ Refresh Data'}
          </button>
          <Link to="/talent-demand/workforce" className="tg-btn-outline">
            <Icon name="user" /> Workforce Roster
          </Link>
          <Link to="/talent-demand/demands" className="tg-btn-primary">
            <Icon name="folder" /> Open Demands
          </Link>
        </div>
      </div>

      {/* 5 Summary KPI Cards (matching Forge skills-heatmap-page) */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
          gap: '14px',
          marginBottom: '22px',
        }}
        aria-label="Skills gap summary"
      >
        {[
          {
            key: 'All',
            label: 'Total Skills',
            value: heatmap?.totalSkills ?? 0,
            footer: 'Tracked across demands & bench',
            color: '#0f172a',
            activeBorder: '#ea580c',
            icon: <Icon name="chart" />,
            iconBg: '#f1f5f9',
            iconColor: '#475569',
          },
          {
            key: 'CRITICAL',
            label: 'Critical Gaps',
            value: heatmap?.criticalSkills ?? 0,
            footer: '0 bench engineers available',
            color: '#dc2626',
            activeBorder: '#dc2626',
            icon: '!',
            iconBg: '#fef2f2',
            iconColor: '#dc2626',
          },
          {
            key: 'HIGH',
            label: 'High Gaps',
            value: heatmap?.highSkills ?? 0,
            footer: '60%+ demand uncovered',
            color: '#ea580c',
            activeBorder: '#ea580c',
            icon: '▲',
            iconBg: '#fff7ed',
            iconColor: '#ea580c',
          },
          {
            key: 'MEDIUM',
            label: 'Medium Gaps',
            value: heatmap?.mediumSkills ?? 0,
            footer: 'Partial bench coverage',
            color: '#d97706',
            activeBorder: '#d97706',
            icon: '●',
            iconBg: '#fffbeb',
            iconColor: '#d97706',
          },
          {
            key: 'LOW',
            label: 'Low / Healthy',
            value: heatmap?.lowSkills ?? 0,
            footer: 'Adequate internal supply',
            color: '#16a34a',
            activeBorder: '#16a34a',
            icon: '✓',
            iconBg: '#f0fdf4',
            iconColor: '#16a34a',
          },
        ].map((card) => {
          const isActive = gapFilter === card.key;
          return (
            <article
              key={card.key}
              onClick={() => setGapFilter(card.key)}
              style={{
                background: '#ffffff',
                border: isActive ? `1.5px solid ${card.activeBorder}` : '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '16px 18px',
                boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    letterSpacing: '0.05em',
                    textTransform: 'uppercase',
                    color: '#64748b',
                  }}
                >
                  {card.label}
                </span>
                <span
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '999px',
                    background: card.iconBg,
                    color: card.iconColor,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '12px',
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {card.icon}
                </span>
              </div>
              <div
                style={{
                  fontSize: '28px',
                  fontWeight: 800,
                  lineHeight: 1.1,
                  color: card.color,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {isLoading ? '…' : card.value}
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', lineHeight: 1.35 }}>
                {card.footer}
              </div>
            </article>
          );
        })}
      </section>

      {/* Filter & Sort Toolbar Card */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '12px',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          padding: '10px 14px',
          marginBottom: '16px',
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)',
        }}
      >
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {['All', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((level) => {
            const active = gapFilter === level;
            return (
              <button
                key={level}
                type="button"
                onClick={() => setGapFilter(level)}
                style={{
                  padding: '6px 14px',
                  borderRadius: '999px',
                  border: active ? '1px solid #fcd34d' : '1px solid #e2e8f0',
                  background: active ? '#fef3c7' : '#ffffff',
                  color: active ? '#92400e' : '#475569',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {level === 'All' ? 'All Severities' : GAP_BADGE_STYLES[level]?.label || level}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'nowrap', alignItems: 'center' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter skill…"
            style={{
              padding: '7px 12px',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              fontSize: '0.84rem',
              width: '190px',
            }}
          />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            style={{
              padding: '7px 12px',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              background: '#ffffff',
              fontSize: '0.84rem',
            }}
          >
            <option value="gapScore">Sort: Highest Gap</option>
            <option value="demandCount">Sort: Most Demanded</option>
            <option value="benchCount">Sort: Most on Bench</option>
            <option value="skillName">Sort: Skill Name (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Skills Matrix Table Card */}
      <div
        className="tg-table-card"
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
        }}
      >

        {error ? (
          <div style={{ padding: '28px', textAlign: 'center', color: '#b91c1c' }}>
            Unable to load skills heatmap ({error?.data?.message || error?.message || 'Error'}).
          </div>
        ) : isLoading ? (
          <div style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>Calculating skills matrix…</div>
        ) : filteredSkills.length === 0 ? (
          <div style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>
            No skills match the selected filters.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="tg-table">
              <thead>
                <tr>
                  <th>Skill</th>
                  <th>Open Demand</th>
                  <th>Bench Available</th>
                  <th>Total Org Supply</th>
                  <th>Gap (Shortage)</th>
                  <th>Gap Severity</th>
                </tr>
              </thead>
              <tbody>
                {filteredSkills.map((sk) => {
                  const meta = GAP_BADGE_STYLES[sk.gapLevel] || GAP_BADGE_STYLES.LOW;
                  return (
                    <tr key={sk.skillName}>
                      <td>
                        <strong style={{ color: '#0f172a' }}>{sk.skillName}</strong>
                      </td>
                      <td>{sk.demandCount}</td>
                      <td>
                        <strong style={{ color: sk.benchCount > 0 ? '#15803d' : '#b91c1c' }}>
                          {sk.benchCount}
                        </strong>
                      </td>
                      <td>{sk.totalSupplyCount}</td>
                      <td>{sk.gapCount}</td>
                      <td style={{ minWidth: '170px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                          <span
                            style={{
                              padding: '2px 9px',
                              borderRadius: '999px',
                              background: meta.bg,
                              color: meta.color,
                              fontSize: '0.73rem',
                              fontWeight: 700,
                            }}
                          >
                            {meta.label}
                          </span>
                          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: meta.color }}>
                            {sk.gapScore}%
                          </span>
                        </div>
                        <div style={{ height: '6px', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${Math.min(100, sk.gapScore)}%`,
                              height: '100%',
                              background: meta.bar,
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
