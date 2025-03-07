import mongoose from "mongoose";

const UsecaseSchema = new mongoose.Schema(
	{
		referralBonus: {
			type: String,
			default: "enable",
		},
		referralBonusType: {
			type: String,
			default: "wallet",
		},
		referralBonusFixed: {
			type: String,
			default: "fixed",
		},
		referralBonusValue: {
			type: Number,
			default: 1,
		},
		referralBonusLimit: {
			type: Number,
			default: 1,
		},
		referralBonusMini: {
			type: Number,
		},
		referralCommission: {
			type: Number,
			default: 10,
		},
		registration: {
			type: String,
			default: "enable",
		},
		otpRegistration: {
			type: String,
			default: "enable",
		},
		transferFund: {
			type: String,
			default: "enable",
		},
		transferFundLimit: {
			type: Number,
			default: 2,
		},
		duplicateTransactionTimer: {
			type: Number,
			default: 2,
		},
		duplicateTransactionTimerStatus: {
			type: String,
			default: "enable",
		},
		autoFund: {
			type: String,
			default: "enable",
		},
		fundWallet: {
			type: String,
			default: "enable",
		},
		fundWalletPaystack: {
			type: String,
			default: "enable",
		},
		fundWalletFlutterwave: {
			type: String,
			default: "disable",
		},
		fundWalletBudpay: {
			type: String,
			default: "enable",
		},
		fundWalletBudpayCard: {
			type: String,
			default: "enable",
		},
		fundWalletPaymentpoint: {
			type: String,
			default: "enable",
		},
		fundWalletPayvessel: {
			type: String,
			default: "enable",
		},
		fundWalletPalmpay: {
			type: String,
			default: "enable",
		},
		fundWalletPayvesselCard: {
			type: String,
			default: "enable",
		},
		fundWalletBillStack: {
			type: String,
			default: "enable",
		},
		fundWalletBillStackCard: {
			type: String,
			default: "enable",
		},
		fundWalletCharges: {
			type: Number,
			default: 20,
		},
		fundWalletMonnify: {
			type: String,
			default: "enable",
		},
		fundWalletMonnifyCard: {
			type: String,
			default: "enable",
		},
		airtime: {
			type: String,
			default: "enable",
		},
		airtimePin: {
			type: String,
			default: "enable",
		},
		electricity: {
			type: String,
			default: "enable",
		},
		education: {
			type: String,
			default: "enable",
		},
		cables: {
			type: String,
			default: "enable",
		},
		data: {
			type: String,
			default: "enable",
		},
		airtimeMini: {
			type: Number,
			default: 100,
		},
		airtimeMax: {
			type: Number,
			default: 5000,
		},
		airtimeToCash: {
			type: String,
			default: "enable",
		},
		airtimeToCashMini: {
			type: Number,
			default: 100,
		},
		airtimeToCashMax: {
			type: Number,
			default: 5000,
		},
		cardFundingMini: {
			type: Number,
			default: 100,
		},
		cardFundingMax: {
			type: Number,
			default: 5000,
		},
		resellerUpgrade: {
			type: String,
			default: "enable",
		},
		resellerUpgradeFee: {
			type: Number,
			default: 1000,
		},
		standaloneUpgrade: {
			type: String,
			default: "enable",
		},
		standaloneUpgradeFee: {
			type: Number,
			default: 1000,
		},
		topuserUpgrade: {
			type: String,
			default: "enable",
		},
		topuserUpgradeFee: {
			type: Number,
			default: 1000,
		},
		bizReseller: {
			type: Number,
			default: 100,
		},
		bizUser: {
			type: Number,
			default: 100,
		},
		bvnCharge: {
			type: Number,
			default: 10,
		},
		ninCharge: {
			type: Number,
			default: 60,
		},
		apiStatus: {
			type: String,
			default: "enable",
		},
		appStatus: {
			type: String,
			default: "enable",
		},
		webStatus: {
			type: String,
			default: "enable",
		},
		adminStatus: {
			type: String,
			default: "enable",
		},
		verifyStandalone: {
			type: Number,
		},
		verifyReseller: {
			type: Number,
		},
		verifyUser: {
			type: Number,
		},
	},
	{ timestamps: true }
);

export default mongoose.model("Usecase", UsecaseSchema);
