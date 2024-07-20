import mongoose from "mongoose";

const SettingsSchema = new mongoose.Schema(
	{
		minimumDeposit: {
			type: Number,
			default: 3000,
		},
		mtnCommission: {
			type: Number,
			default: 2.0,
		},
		gloCommission: {
			type: Number,
			default: 3.0,
		},
		airtelCommission: {
			type: Number,
			default: 2.0,
		},
		mobile9Commission: {
			type: Number,
			default: 3.0,
		},
		mtnResellerCommission: {
			type: Number,
			default: 2.0,
		},
		gloResellerCommission: {
			type: Number,
			default: 3.0,
		},
		airtelResellerCommission: {
			type: Number,
			default: 2.0,
		},
		mobile9ResellerCommission: {
			type: Number,
			default: 3.0,
		},
		mtnStandaloneCommission: {
			type: Number,
			default: 2.0,
		},
		gloStandaloneCommission: {
			type: Number,
			default: 3.0,
		},
		airtelStandaloneCommission: {
			type: Number,
			default: 2.0,
		},
		mobile9StandaloneCommission: {
			type: Number,
			default: 3.0,
		},
		mtnCardCommission: {
			type: Number,
			default: 2.0,
		},
		gloCardCommission: {
			type: Number,
			default: 3.0,
		},
		airtelCardCommission: {
			type: Number,
			default: 2.0,
		},
		mobile9CardCommission: {
			type: Number,
			default: 3.0,
		},
		mtnCardResellerCommission: {
			type: Number,
			default: 2.0,
		},
		gloCardResellerCommission: {
			type: Number,
			default: 3.0,
		},
		airtelCardResellerCommission: {
			type: Number,
			default: 2.0,
		},
		mobile9CardResellerCommission: {
			type: Number,
			default: 3.0,
		},
		mtnCardStandaloneCommission: {
			type: Number,
			default: 2.0,
		},
		gloCardStandaloneCommission: {
			type: Number,
			default: 3.0,
		},
		airtelCardStandaloneCommission: {
			type: Number,
			default: 2.0,
		},
		mobile9CardStandaloneCommission: {
			type: Number,
			default: 3.0,
		},
		cablesCommission: {
			type: Number,
			default: 0.5,
		},
		electricityCommission: {
			type: Number,
			default: 0.5,
		},
		educationCommission: {
			type: Number,
			default: 1,
		},
		cablesResellerCommission: {
			type: Number,
			default: 0.5,
		},
		electricityResellerCommission: {
			type: Number,
			default: 0.5,
		},
		educationResellerCommission: {
			type: Number,
			default: 1,
		},
		cablesStandaloneCommission: {
			type: Number,
			default: 0.5,
		},
		electricityStandaloneCommission: {
			type: Number,
			default: 0.5,
		},
		educationStandaloneCommission: {
			type: Number,
			default: 1,
		},
		airtimeToCashCommission: {
			type: Number,
			default: 80,
		},
		bulkSMSCharge: {
			type: Number,
			default: 4,
		},
	},
	{ timestamps: true }
);

export default mongoose.model("Settings", SettingsSchema);
