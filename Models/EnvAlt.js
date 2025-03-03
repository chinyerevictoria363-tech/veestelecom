import mongoose from "mongoose";

const EnvAltSchema = new mongoose.Schema(
	{
		agentAccountName: String,
		mailUser: String,
		mailPass: String,
		cloudinaryKey: String,
		cloudinarySecret: String,
		cloudinaryName: String,
		teetopApiEndpoint: String,
		vickybestApiEndpoint: String,
		moavoxpayApiEndpoint: String,
		datastationUrl: String,
		imageUrl: String,
		onsignalAppId: String,
		onesignalApiKey: String,
		kemtechApiEndpoint: String,
		honourworldApiEndpoint: String,
		clubkonnectCallbackUrl: String,
		dashboardEndpoint: String,
		monnifyApiKey: String,
		monnifyApiEndpoint: String,
		monnifyContractCode: String,
		monnifySecretKey: String,
		billstackSecretKey: String,
		billstackPublicKey: String,
		flutterwaveSecretKey: String,
		flutterwavePublicKey: String,
		paystackKey: String,
		palmpayAppId: String,
		palmpayPrivateKey: String,
		palmpayPublicKey: String,
		budpaySecretKey: String,
		budpayApiEndpoint: String,
		payvesselApiKey: String,
		payvesselSecretKey: String,
		payvesselBusinessID: String,
	},
	{ timestamps: true }
);

export default mongoose.model("EnvAlt", EnvAltSchema);
