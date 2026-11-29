import React, { useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { MonthlyTrend } from '../models/dashboard.model';
import { useTheme } from '../theme/ThemeContext';
import { useSettings } from '../context/SettingsContext';
import { formatMonthLabel } from '../utils/dateUtils';
import { formatShortNumber } from '../utils/formatters';
import { selectionTap } from '../utils/haptics';

interface MonthlyBarChartProps {
  data: MonthlyTrend[];
}

export function MonthlyBarChart({ data }: MonthlyBarChartProps) {
  const { colors } = useTheme();
  const { formatCurrency } = useSettings();
  const [width, setWidth] = useState(320);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) setWidth(w);
  };

  if (!data || data.length === 0) return null;

  const chartHeight = 180;
  const padLeft = 42;
  const padRight = 12;
  const padTop = 14;
  const padBottom = 28;
  const innerWidth = Math.max(width - padLeft - padRight, 120);
  const innerHeight = chartHeight - padTop - padBottom;

  const maxVal = Math.max(
    ...data.flatMap((d) => [d.totalExpenses, d.totalSavings]),
    100
  );
  const yMax = Math.ceil(maxVal * 1.15);

  const groupWidth = innerWidth / data.length;
  const barWidth = Math.min(Math.max(groupWidth * 0.28, 8), 18);
  const barGap = 4;

  const selected = selectedIdx !== null ? data[selectedIdx] : null;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>6-Month Trend</Text>
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: colors.danger }]} />
            <Text style={[styles.legendText, { color: colors.textSecondary }]}>Expenses</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: colors.success }]} />
            <Text style={[styles.legendText, { color: colors.textSecondary }]}>Savings</Text>
          </View>
        </View>
      </View>

      {selected && (
        <View
          style={[
            styles.tooltip,
            { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.tooltipMonth, { color: colors.text }]}>
            {formatMonthLabel(selected.month, true)}
          </Text>
          <Text style={[styles.tooltipVal, { color: colors.danger }]}>
            Exp: {formatCurrency(selected.totalExpenses)}
          </Text>
          <Text style={[styles.tooltipVal, { color: colors.success }]}>
            Sav: {formatCurrency(selected.totalSavings)}
          </Text>
        </View>
      )}

      <View onLayout={onLayout}>
        <Svg width={width} height={chartHeight}>
          {[0, 0.5, 1].map((ratio) => {
            const y = padTop + innerHeight * (1 - ratio);
            const val = yMax * ratio;
            return (
              <G key={ratio}>
                <Line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke={colors.border}
                  strokeDasharray="3,3"
                  strokeWidth={1}
                />
                <SvgText
                  x={padLeft - 6}
                  y={y + 4}
                  fontSize={10}
                  fill={colors.textMuted}
                  textAnchor="end"
                >
                  {formatShortNumber(val)}
                </SvgText>
              </G>
            );
          })}

          {data.map((d, idx) => {
            const centerX = padLeft + groupWidth * idx + groupWidth / 2;
            const expH = Math.max((d.totalExpenses / yMax) * innerHeight, d.totalExpenses > 0 ? 3 : 0);
            const savH = Math.max((d.totalSavings / yMax) * innerHeight, d.totalSavings > 0 ? 3 : 0);
            const expX = centerX - barWidth - barGap / 2;
            const savX = centerX + barGap / 2;
            const expY = padTop + innerHeight - expH;
            const savY = padTop + innerHeight - savH;

            const [yr, mo] = d.month.split('-');
            const label = new Date(parseInt(yr, 10), parseInt(mo, 10) - 1, 1).toLocaleDateString(
              'en-US',
              { month: 'short' }
            );

            const isSel = selectedIdx === idx;

            return (
              <G key={d.month}>
                <Rect
                  x={expX}
                  y={expY}
                  width={barWidth}
                  height={expH}
                  rx={4}
                  fill={colors.danger}
                  opacity={selectedIdx === null || isSel ? 0.9 : 0.45}
                />
                <Rect
                  x={savX}
                  y={savY}
                  width={barWidth}
                  height={savH}
                  rx={4}
                  fill={colors.success}
                  opacity={selectedIdx === null || isSel ? 0.9 : 0.45}
                />
                <SvgText
                  x={centerX}
                  y={chartHeight - 8}
                  fontSize={11}
                  fontWeight={isSel ? '700' : '500'}
                  fill={isSel ? colors.primary : colors.textMuted}
                  textAnchor="middle"
                >
                  {label}
                </SvgText>
              </G>
            );
          })}
        </Svg>

        {/* Transparent touch targets over each month column */}
        <View style={[styles.touchOverlay, { left: padLeft, width: innerWidth, height: chartHeight }]}>
          {data.map((d, idx) => (
            <TouchableOpacity
              key={d.month}
              style={{ flex: 1, height: '100%' }}
              onPress={() => {
                selectionTap();
                setSelectedIdx(selectedIdx === idx ? null : idx);
              }}
              accessibilityLabel={`Inspect ${d.month}`}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  legend: {
    flexDirection: 'row',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    fontWeight: '600',
  },
  tooltip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8,
  },
  tooltipMonth: {
    fontSize: 12,
    fontWeight: '700',
  },
  tooltipVal: {
    fontSize: 12,
    fontWeight: '700',
  },
  touchOverlay: {
    position: 'absolute',
    top: 0,
    flexDirection: 'row',
  },
});
