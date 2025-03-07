import express from "express";
import {
	UserActive,
	UserAdminAuth,
	UserAuth,
	UserAuthSouceNecessary,
	UserAuthSouceNecessaryChecker,
	UserNonApiAuth,
} from "../Middlewares/Auth.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import UseCaseModel from "../Models/UseCaseModel.js";
import PermissionModel from "../Models/PermissionModel.js";

const router = express.Router();

export const UseCasePermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "usecasedetails",
			});
			if (!findOne)
				return ErrorResponse(res, 400, "Permission denied", "permission");
		}
		next();
	} catch (error) {
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}` }],
		});
	}
};

router
	.route("/")
	.get(UserAuth, async (req, res) => {
		try {
			let usecase = await UseCaseModel.find();

			var newUseCase;
			if (usecase?.length === 0) {
				var newUseCase = new UseCaseModel({
					airtimeToCashMax: 5000,
				});
				await newUseCase.save();
			} else {
				newUseCase = usecase[0];
			}

			res.json({ data: usecase[0] });
		} catch (error) {
			console.log(error.message);
			return res.status(500).json({
				error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
			});
		}
	})
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UseCasePermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		async (req, res) => {
			try {
				let {
					otpRegistration,
					registration,
					transferFund,
					transferFundLimit,
					duplicateTransactionTimer,
					fundWallet,
					airtime,
					electricity,
					cables,
					data,
					airtimeToCash,
					airtimeToCashMini,
					airtimeToCashMax,
					cardFundingMini,
					cardFundingMax,
					airtimeMini,
					airtimeMax,
					education,
					autoFund,
					resellerUpgrade,
					resellerUpgradeFee,
					standaloneUpgrade,
					standaloneUpgradeFee,
					topuserUpgrade,
					topuserUpgradeFee,
					fundWalletPaystack,
					fundWalletFlutterwave,
					fundWalletBudpay,
					fundWalletBudpayCard,
					fundWalletPalmpay,
					fundWalletPayvessel,
					fundWalletPayvesselCard,
					fundWalletPaymentpoint,
					fundWalletBillStack,
					fundWalletBillStackCard,
					fundWalletCharges,
					fundWalletMonnify,
					fundWalletMonnifyCard,
					bizReseller,
					bizStandalone,
					bizUser,
					referralBonus,
					referralBonusType,
					referralBonusFixed,
					referralBonusValue,
					referralBonusLimit,
					referralBonusMini,
					referralCommission,
					apiStatus,
					appStatus,
					webStatus,
					adminStatus,
					duplicateTransactionTimerStatus,
				} = req.body;

				let usecase = await UseCaseModel.find();
				var newUseCase;
				if (usecase?.length === 0) {
					var newUseCase = new UseCaseModel({
						airtimeToCashMax: 5000,
					});
					await newUseCase.save();
				} else {
					newUseCase = usecase[0];
				}
				let valueArr = ["disable", "enable"],
					caseStudy = "";
				if (referralBonus) {
					caseStudy = "Referral bonus";
					if (!valueArr?.includes(referralBonus))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "referralBonus",
								suggestions: valueArr,
							},
						]);
				}
				if (duplicateTransactionTimerStatus) {
					caseStudy = "Duplicate Transaction Timer Status";
					if (!valueArr?.includes(duplicateTransactionTimerStatus))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "duplicateTransactionTimerStatus",
								suggestions: valueArr,
							},
						]);
				}
				if (referralBonusFixed) {
					caseStudy = "Referral bonus";
					let valueArr = ["fixed", "percentage"];
					if (!valueArr?.includes(referralBonusFixed))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "referralBonusFixed",
								suggestions: valueArr,
							},
						]);
				}
				if (referralBonusType) {
					caseStudy = "Referral bonus type";
					let valueArr = ["wallet", "transaction"];
					if (!valueArr?.includes(referralBonusType))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "referralBonusType",
								suggestions: valueArr,
							},
						]);
				}
				if (referralBonusValue) {
					caseStudy = "Referral bonus value";
					if (Number(referralBonusValue) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"referralBonusValue"
						);
				}
				if (referralBonusLimit) {
					caseStudy = "Referral bonus limit";
					if (Number(referralBonusLimit) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"referralBonusLimit"
						);
				}
				if (referralBonusMini) {
					caseStudy = "Referral bonus wallet minimum deposit";
					if (Number(referralBonusMini) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"referralBonusMini"
						);
				}
				if (referralCommission) {
					caseStudy = "Referral upgrade percentage";
					if (Number(referralCommission) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"referralCommission"
						);
				}
				if (fundWalletMonnify) {
					caseStudy = "Monnify visibility option";
					if (!valueArr?.includes(fundWalletMonnify))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "fundWalletMonnify",
								suggestions: valueArr,
							},
						]);
				}
				if (fundWalletMonnifyCard) {
					caseStudy = "Monnify card option";
					if (!valueArr?.includes(fundWalletMonnifyCard))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "fundWalletMonnifyCard",
								suggestions: valueArr,
							},
						]);
				}
				if (fundWalletPaystack) {
					caseStudy = "Paystack card option";
					if (!valueArr?.includes(fundWalletPaystack))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "fundWalletPaystack",
								suggestions: valueArr,
							},
						]);
				}
				if (fundWalletFlutterwave) {
					caseStudy = "Flutterwave card option";
					if (!valueArr?.includes(fundWalletFlutterwave))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "fundWalletFlutterwave",
								suggestions: valueArr,
							},
						]);
				}
				if (fundWalletBudpay) {
					caseStudy = "Budpay visibility option";
					if (!valueArr?.includes(fundWalletBudpay))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "fundWalletBudpay",
								suggestions: valueArr,
							},
						]);
				}
				if (fundWalletBudpayCard) {
					caseStudy = "Budpay card option";
					if (!valueArr?.includes(fundWalletBudpayCard))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "fundWalletBudpayCard",
								suggestions: valueArr,
							},
						]);
				}
				if (fundWalletPalmpay) {
					caseStudy = "Palmpay visibility option";
					if (!valueArr?.includes(fundWalletPalmpay))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "fundWalletPalmpay",
								suggestions: valueArr,
							},
						]);
				}
				if (fundWalletPaymentpoint) {
					caseStudy = "Paymentpoint visibility option";
					if (!valueArr?.includes(fundWalletPaymentpoint))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "fundWalletPaymentpoint",
								suggestions: valueArr,
							},
						]);
				}
				if (fundWalletPayvessel) {
					caseStudy = "Payvessel visibility option";
					if (!valueArr?.includes(fundWalletPayvessel))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "fundWalletPayvessel",
								suggestions: valueArr,
							},
						]);
				}
				if (fundWalletPayvesselCard) {
					caseStudy = "Payvessel card option";
					if (!valueArr?.includes(fundWalletPayvesselCard))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "fundWalletPayvesselCard",
								suggestions: valueArr,
							},
						]);
				}
				if (fundWalletBillStack) {
					caseStudy = "BillStack visibility option";
					if (!valueArr?.includes(fundWalletBillStack))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "fundWalletBillStack",
								suggestions: valueArr,
							},
						]);
				}
				if (fundWalletBillStackCard) {
					caseStudy = "BillStack card option";
					if (!valueArr?.includes(fundWalletBillStackCard))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "fundWalletBillStackCard",
								suggestions: valueArr,
							},
						]);
				}
				if (fundWalletCharges) {
					caseStudy = "Wallet Funding Charges";
					if (Number(fundWalletCharges) < 1)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"fundWalletCharges"
						);
				}
				if (otpRegistration) {
					caseStudy = "OTP registration";
					if (!valueArr?.includes(otpRegistration))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "otpRegistration",
								suggestions: valueArr,
							},
						]);
				}
				if (apiStatus) {
					caseStudy = "API Request";
					if (!valueArr?.includes(apiStatus))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "apiStatus",
								suggestions: valueArr,
							},
						]);
				}
				if (appStatus) {
					caseStudy = "APP Request";
					if (!valueArr?.includes(appStatus))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "appStatus",
								suggestions: valueArr,
							},
						]);
				}
				if (webStatus) {
					caseStudy = "Website Request";
					if (!valueArr?.includes(webStatus))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "webStatus",
								suggestions: valueArr,
							},
						]);
				}
				if (adminStatus) {
					caseStudy = "Admin Request";
					if (!valueArr?.includes(adminStatus))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "adminStatus",
								suggestions: valueArr,
							},
						]);
				}
				if (registration) {
					caseStudy = "Registration";
					if (!valueArr?.includes(registration))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "registration",
								suggestions: valueArr,
							},
						]);
				}
				if (transferFund) {
					caseStudy = "wallet-to-wallet";
					if (!valueArr?.includes(transferFund))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "transferFund",
								suggestions: valueArr,
							},
						]);
				}
				if (transferFundLimit) {
					caseStudy = "Transfer Fund limit";
					if (Number(transferFundLimit) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"transferFundLimit"
						);
				}
				if (duplicateTransactionTimer) {
					caseStudy = "Possible Duplicate transaction timer";
					if (Number(duplicateTransactionTimer) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"duplicateTransactionTimer"
						);
				}
				if (fundWallet) {
					caseStudy = "Card funding";
					if (!valueArr?.includes(fundWallet))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "fundWallet",
								suggestions: valueArr,
							},
						]);
				}
				if (airtimeToCash) {
					caseStudy = "Airtime to cash";
					if (!valueArr?.includes(airtimeToCash))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "airtimeToCash",
								suggestions: valueArr,
							},
						]);
				}
				if (airtime) {
					caseStudy = "Airtime";
					if (!valueArr?.includes(airtime))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "airtime",
								suggestions: valueArr,
							},
						]);
				}
				if (education) {
					caseStudy = "Education";
					if (!valueArr?.includes(education))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "education",
								suggestions: valueArr,
							},
						]);
				}
				if (data) {
					caseStudy = "Data";
					if (!valueArr?.includes(data))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "data",
								suggestions: valueArr,
							},
						]);
				}
				if (cables) {
					caseStudy = "Cables";
					if (!valueArr?.includes(cables))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "cables",
								suggestions: valueArr,
							},
						]);
				}
				if (electricity) {
					caseStudy = "Electricity";
					if (!valueArr?.includes(electricity))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "electricity",
								suggestions: valueArr,
							},
						]);
				}
				if (autoFund) {
					caseStudy = "Automatic wallet funding";
					if (!valueArr?.includes(autoFund))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "autoFund",
								suggestions: valueArr,
							},
						]);
				}
				if (resellerUpgrade) {
					caseStudy = "Reseller upgrade";
					if (!valueArr?.includes(resellerUpgrade))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "resellerUpgrade",
								suggestions: valueArr,
							},
						]);
				}
				if (standaloneUpgrade) {
					caseStudy = "Standalone upgrade";
					if (!valueArr?.includes(standaloneUpgrade))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "standaloneUpgrade",
								suggestions: valueArr,
							},
						]);
				}
				if (topuserUpgrade) {
					caseStudy = "Topuser upgrade";
					if (!valueArr?.includes(topuserUpgrade))
						return ErrorResponse(res, 400, null, null, [
							{
								msg: "Request type not valid",
								param: "topuserUpgrade",
								suggestions: valueArr,
							},
						]);
				}
				if (airtimeToCashMini) {
					caseStudy = "Minimum airtime to cash";
					if (Number(airtimeToCashMini) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"airtimeToCashMini"
						);
				}
				if (airtimeToCashMax) {
					caseStudy = "Maximum airtime to cash";
					if (Number(airtimeToCashMax) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"airtimeToCashMax"
						);
				}
				if (airtimeMini) {
					caseStudy = "Minimum airtime purchase";
					if (Number(airtimeMini) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"airtimeMini"
						);
				}
				if (airtimeMax) {
					caseStudy = "Maximum airtime purchase";
					if (Number(airtimeMax) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"airtimeMax"
						);
				}
				if (cardFundingMini) {
					caseStudy = "Minimum card funding amount";
					if (Number(cardFundingMini) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"cardFundingMini"
						);
				}
				if (cardFundingMax) {
					caseStudy = "Maximum card funding amount";
					if (Number(cardFundingMax) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"cardFundingMax"
						);
				}
				if (resellerUpgradeFee) {
					caseStudy = "Reseller upgrade fee";
					if (Number(resellerUpgradeFee) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"resellerUpgradeFee"
						);
				}
				if (standaloneUpgradeFee) {
					caseStudy = "Standalone upgrade fee";
					if (Number(standaloneUpgradeFee) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"standaloneUpgradeFee"
						);
				}
				if (topuserUpgradeFee) {
					caseStudy = "Topuser upgrade fee";
					if (Number(topuserUpgradeFee) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"topuserUpgradeFee"
						);
				}
				if (bizReseller) {
					caseStudy = "Resellers' business verification fee";
					if (Number(bizReseller) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"bizReseller"
						);
				}
				if (bizStandalone) {
					caseStudy = "Standalones' business verification fee";
					if (Number(bizStandalone) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"bizStandalone"
						);
				}
				if (bizUser) {
					caseStudy = "Users' business verification fee";
					if (Number(bizUser) < 0)
						return ErrorResponse(
							res,
							400,
							"Invalid amount, kindly double check",
							"bizUser"
						);
				}

				await UseCaseModel.findOneAndUpdate(
					{ _id: newUseCase?._id },
					{
						otpRegistration: otpRegistration || newUseCase?.otpRegistration,
						registration: registration || newUseCase?.registration,
						transferFund: transferFund || newUseCase?.transferFund,
						transferFundLimit:
							transferFundLimit || newUseCase?.transferFundLimit,
						duplicateTransactionTimer:
							duplicateTransactionTimer ||
							newUseCase?.duplicateTransactionTimer,
						fundWallet: fundWallet || newUseCase?.fundWallet,
						airtimeToCash: airtimeToCash || newUseCase?.airtimeToCash,
						airtimeToCashMax: airtimeToCashMax || newUseCase?.airtimeToCashMax,
						airtimeToCashMini:
							airtimeToCashMini || newUseCase?.airtimeToCashMini,
						airtimeMax: airtimeMax || newUseCase?.airtimeMax,
						airtimeMini: airtimeMini || newUseCase?.airtimeMini,
						cardFundingMax: cardFundingMax || newUseCase?.cardFundingMax,
						cardFundingMini: cardFundingMini || newUseCase?.cardFundingMini,
						airtime: airtime || newUseCase?.airtime,
						data: data || newUseCase?.data,
						cables: cables || newUseCase?.cables,
						electricity: electricity || newUseCase?.electricity,
						education: education || newUseCase?.education,
						autoFund: autoFund || newUseCase?.autoFund,
						resellerUpgrade: resellerUpgrade || newUseCase?.resellerUpgrade,
						resellerUpgradeFee:
							resellerUpgradeFee || newUseCase?.resellerUpgradeFee,
						standaloneUpgrade:
							standaloneUpgrade || newUseCase?.standaloneUpgrade,
						standaloneUpgradeFee:
							standaloneUpgradeFee || newUseCase?.standaloneUpgradeFee,
						topuserUpgrade: topuserUpgrade || newUseCase?.topuserUpgrade,
						topuserUpgradeFee:
							topuserUpgradeFee || newUseCase?.topuserUpgradeFee,
						fundWalletPaystack:
							fundWalletPaystack || newUseCase?.fundWalletPaystack,
						fundWalletFlutterwave:
							fundWalletFlutterwave || newUseCase?.fundWalletFlutterwave,
						bizReseller: bizReseller || newUseCase?.bizReseller,
						bizStandalone: bizStandalone || newUseCase?.bizStandalone,
						bizUser: bizUser || newUseCase?.bizUser,
						fundWalletBudpay: fundWalletBudpay || newUseCase?.fundWalletBudpay,
						fundWalletBudpayCard:
							fundWalletBudpayCard || newUseCase?.fundWalletBudpayCard,
						fundWalletPalmpay:
							fundWalletPalmpay || newUseCase?.fundWalletPalmpay,
						fundWalletPayvessel:
							fundWalletPayvessel || newUseCase?.fundWalletPayvessel,
						fundWalletPaymentpoint:
							fundWalletPaymentpoint || newUseCase?.fundWalletPaymentpoint,
						fundWalletPayvesselCard:
							fundWalletPayvesselCard || newUseCase?.fundWalletPayvesselCard,
						fundWalletBillStack:
							fundWalletBillStack || newUseCase?.fundWalletBillStack,
						fundWalletBillStackCard:
							fundWalletBillStackCard || newUseCase?.fundWalletBillStackCard,
						fundWalletCharges:
							fundWalletCharges || newUseCase?.fundWalletCharges,
						apiStatus: apiStatus || newUseCase?.apiStatus,
						appStatus: appStatus || newUseCase?.appStatus,
						webStatus: webStatus || newUseCase?.webStatus,
						duplicateTransactionTimerStatus:
							duplicateTransactionTimerStatus ||
							newUseCase?.duplicateTransactionTimerStatus,
						adminStatus: adminStatus || newUseCase?.adminStatus,
						fundWalletMonnify:
							fundWalletMonnify || newUseCase?.fundWalletMonnify,
						fundWalletMonnifyCard:
							fundWalletMonnifyCard || newUseCase?.fundWalletMonnifyCard,
						referralBonus: referralBonus || newUseCase?.referralBonus,
						referralBonusLimit:
							referralBonusLimit || newUseCase?.referralBonusLimit,
						referralBonusMini:
							referralBonusMini || newUseCase?.referralBonusMini,
						referralBonusValue:
							referralBonusValue || newUseCase?.referralBonusValue,
						referralBonusFixed:
							referralBonusFixed || newUseCase?.referralBonusFixed,
						referralBonusType:
							referralBonusType || newUseCase?.referralBonusType,
						referralCommission:
							referralCommission || newUseCase?.referralCommission,
					},
					{ new: true }
				);

				let newUsecase = await UseCaseModel.findOne({ _id: newUseCase?._id });

				res.json({
					msg: `Usecase ${caseStudy ? caseStudy : ""} updated`,
					data: newUsecase,
				});
			} catch (error) {
				console.log(error.message);
				return res.status(500).json({
					error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
				});
			}
		}
	);

export default router;
