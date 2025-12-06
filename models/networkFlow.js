const { DataTypes } = require('sequelize');
const { sequelize } = require('../db');

const NetworkFlow = sequelize.define('NetworkFlow', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  destinationPort: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'destination_port'
  },
  flowDuration: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'flow_duration'
  },
  totalFwdPackets: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'total_fwd_packets'
  },
  totalLengthOfFwdPackets: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'total_length_of_fwd_packets'
  },
  fwdPacketLengthMax: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'fwd_packet_length_max'
  },
  fwdPacketLengthMin: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'fwd_packet_length_min'
  },
  fwdPacketLengthMean: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'fwd_packet_length_mean'
  },
  fwdPacketLengthStd: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'fwd_packet_length_std'
  },
  bwdPacketLengthMax: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'bwd_packet_length_max'
  },
  bwdPacketLengthMin: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'bwd_packet_length_min'
  },
  bwdPacketLengthMean: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'bwd_packet_length_mean'
  },
  bwdPacketLengthStd: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'bwd_packet_length_std'
  },
  flowBytesPerSec: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'flow_bytes_per_sec'
  },
  flowPacketsPerSec: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'flow_packets_per_sec'
  },
  flowIATMean: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'flow_iat_mean'
  },
  flowIATStd: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'flow_iat_std'
  },
  flowIATMax: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'flow_iat_max'
  },
  flowIATMin: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'flow_iat_min'
  },
  fwdIATTotal: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'fwd_iat_total'
  },
  fwdIATMean: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'fwd_iat_mean'
  },
  fwdIATStd: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'fwd_iat_std'
  },
  fwdIATMax: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'fwd_iat_max'
  },
  fwdIATMin: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'fwd_iat_min'
  },
  bwdIATTotal: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'bwd_iat_total'
  },
  bwdIATMean: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'bwd_iat_mean'
  },
  bwdIATStd: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'bwd_iat_std'
  },
  bwdIATMax: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'bwd_iat_max'
  },
  bwdIATMin: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'bwd_iat_min'
  },
  fwdHeaderLength: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'fwd_header_length'
  },
  bwdHeaderLength: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'bwd_header_length'
  },
  fwdPacketsPerSec: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'fwd_packets_per_sec'
  },
  bwdPacketsPerSec: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'bwd_packets_per_sec'
  },
  minPacketLength: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'min_packet_length'
  },
  maxPacketLength: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'max_packet_length'
  },
  packetLengthMean: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'packet_length_mean'
  },
  packetLengthStd: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'packet_length_std'
  },
  packetLengthVariance: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'packet_length_variance'
  },
  finFlagCount: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'fin_flag_count'
  },
  pshFlagCount: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'psh_flag_count'
  },
  ackFlagCount: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'ack_flag_count'
  },
  averagePacketSize: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'average_packet_size'
  },
  subflowFwdBytes: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'subflow_fwd_bytes'
  },
  initWinBytesForward: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'init_win_bytes_forward'
  },
  initWinBytesBackward: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'init_win_bytes_backward'
  },
  actDataPktFwd: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'act_data_pkt_fwd'
  },
  minSegSizeForward: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'min_seg_size_forward'
  },
  activeMean: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'active_mean'
  },
  activeMax: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'active_max'
  },
  activeMin: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'active_min'
  },
  idleMean: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'idle_mean'
  },
  idleMax: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'idle_max'
  },
  idleMin: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'idle_min'
  },
  sourceIP: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'source_ip'
  },
  destinationIP: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'destination_ip'
  },
  sourcePort: {
    type: DataTypes.INTEGER,
    allowNull: true,
    field: 'source_port'
  },
  protocol: {
    type: DataTypes.STRING,
    allowNull: true
  },
  attackType: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'attack_type'
  },
  label: {
    type: DataTypes.STRING,
    allowNull: true
  },
  class: {
    type: DataTypes.STRING,
    allowNull: true
  },
  timestamp: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW
  }
}, {
  tableName: 'network_flows',
  timestamps: true,
  underscored: true
});

module.exports = NetworkFlow;

