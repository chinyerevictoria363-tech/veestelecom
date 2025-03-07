import express from "express";
import { check, query } from "express-validator";
import {
	addCommission,
	addWallet,
	debitBonus,
	debitCommission,
	debitWallet,
	deleteCardSaved,
	disableWalletPin,
	fundWallet,
	fundWalletFlutterwave,
	fundWalletMonnify,
	generateBillStackVirtualAccount,
	generateBudpayVirtualAccount,
	generatePalmpayVirtualAccount,
	generatePaymentPointVirtualAccount,
	generatePayvesselVirtualAccount,
	generateTransactionReference,
	generateVirtualAccount,
	generateWalletAccount,
	getCardSaved,
	getCommissionStat,
	getManualApproval,
	getWalletBalance,
	getWalletBonusHistory,
	getWalletFundingHistory,
	getWalletHistory,
	getWalletManualHistory,
	getWalletProviderStat,
	getWalletStat,
	getWalletStatDay,
	getWalletStatMonth,
	getWalletUser,
	giveBonus,
	initiateBudpayFunding,
	initiateMonnifyFunding,
	moveBonus,
	moveCommission,
	moveReferral,
	setWalletPin,
	transferFund,
	updateManualApproval,
	updateVirtualAccount,
	verifyBudpay,
	WebhookBudpay,
	WebhookFlutterwave,
	WebhookLinkBillStack,
	WebhookLinkPalmpay,
	WebhookLinkPaymentPoint,
	WebhookLinkPaystack,
	WebhookLinkPayvessel,
	WebhookMonnify,
} from "../Controllers/WalletController.js";
import {
	UserActive,
	UserAdminAuth,
	UserAuth,
	UserAuthNonNecessary,
	UserAuthSouceNecessary,
	UserAuthSouceNecessaryChecker,
	UserNonApiAuth,
} from "../Middlewares/Auth.js";
import PermissionModel from "../Models/PermissionModel.js";
import { ErrorResponse } from "../Middlewares/ClassExports.cjs";
import { getCachedProduct } from "../Controllers/TransactionController.js";
import {
	MaximumLimiter,
	timeRestrictionMiddleware,
} from "../Middlewares/RateLimiter.js";

const router = express.Router();

export const WalletGiveBonusPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "walletgivebonus",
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

export const WalletDebitCreditPermission = async (req, res, next) => {
	try {
		if (req?.user?.privilege !== "superadmin") {
			let findOne = await PermissionModel.findOne({
				user: { $in: [req?.user?._id] },
				slug: "walletdebitcredit",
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
	.get(
		UserAuth,
		UserNonApiAuth,
		[query("type", "Wallet type is required").notEmpty()],
		getWalletHistory
	);

router
	.route("/manage-wallet-provider")
	.get(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProduct,
		getWalletProviderStat
	)
	.post(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		[query("provider", "Provider type required").notEmpty()],
		getCachedProduct,
		getWalletFundingHistory
	);

router
	.route("/manage-paystack")
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		[check("reference", "Payment reference required").notEmpty()],
		fundWallet
	);

router
	.route("/manage-monnify")
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		[check("transactionReference", "Payment reference required").notEmpty()],
		fundWalletMonnify
	)
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		[check("amount", "Amount required").isNumeric()],
		initiateMonnifyFunding
	);

router
	.route("/manage-flutterwave")
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		[
			check("flw_ref", "Payment reference required").notEmpty(),
			check("transaction_id", "Payment transaction id required").notEmpty(),
			check("amount", "Amount required").isNumeric(),
		],
		fundWalletFlutterwave
	);

router
	.route("/manage-budpay")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		[check("amount", "Amount required").isNumeric()],
		initiateBudpayFunding
	)
	.post(verifyBudpay);

router
	.route("/manage-referral")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		moveReferral
	);

router
	.route("/manual-funding")
	.get(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProduct,
		getWalletManualHistory
	);

router
	.route("/manage-funding")
	.get(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		[check("type", "Provider required").notEmpty()],
		getCachedProduct,
		getWalletManualHistory
	);

router
	.route("/manage-pending-history")
	.get(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		[query("type", "Pending history type is required").notEmpty()],
		getCachedProduct,
		getManualApproval
	);

router
	.route("/manage-pending-history/:id")
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		updateManualApproval
	);

router
	.route("/manage-bonus")
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		WalletGiveBonusPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[check("amount", "Amount required").isNumeric()],
		giveBonus
	)
	.patch(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		WalletGiveBonusPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[check("amount", "Amount required").isNumeric()],
		debitBonus
	)
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		moveBonus
	)
	.get(UserAuth, UserAdminAuth, UserNonApiAuth, getWalletBonusHistory);

router
	.route("/manage-commission")
	.get(
		UserAuth,
		UserNonApiAuth,
		UserAdminAuth,
		getCachedProduct,
		getCommissionStat
	)
	.post(
		UserAuth,
		UserAdminAuth,
		UserNonApiAuth,
		WalletDebitCreditPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[
			check("amount", "Amount is required").isNumeric(),
			check("type", "Type is required").notEmpty(),
			check("user", "User is required").notEmpty(),
		],
		addCommission
	)
	.patch(
		UserAuth,
		UserAdminAuth,
		UserNonApiAuth,
		WalletDebitCreditPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[
			check("amount", "Amount is required").isNumeric(),
			check("type", "Type is required").notEmpty(),
			check("user", "User is required").notEmpty(),
		],
		debitCommission
	)
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		moveCommission
	);

router.route("/manage-wallet-balance").get(UserAuth, getWalletBalance);

router
	.route("/manage-wallet-stat")
	.get(UserAuth, UserNonApiAuth, getWalletStat);

router
	.route("/manage-wallet-stat-monthly")
	.get(UserAuth, UserNonApiAuth, getWalletStatMonth);

router
	.route("/manage-wallet-stat-daily")
	.get(UserAuth, UserNonApiAuth, getWalletStatDay);

router
	.route("/manage-wallet-debit-user")
	.post(
		UserAuth,
		UserAdminAuth,
		UserNonApiAuth,
		WalletDebitCreditPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		timeRestrictionMiddleware,
		[
			check("amount", "Amount is required").isNumeric(),
			check("type", "Type is required").notEmpty(),
			check("user", "User is required").notEmpty(),
		],
		debitWallet
	);

router
	.route("/manage-wallet-pin")
	.post(
		UserAuth,
		UserNonApiAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[check("pin", "Pin is required").isNumeric()],
		setWalletPin
	)
	.delete(
		UserAuth,
		UserNonApiAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[check("pin", "Pin is required").isNumeric()],
		disableWalletPin
	)
	.put(
		UserAuth,
		UserNonApiAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[
			check("pin", "Pin is required").isNumeric(),
			check("oldPin", "Old Pin is required").isNumeric(),
		],
		setWalletPin
	);

router
	.route("/manage-wallet")
	.get(UserAuth, UserNonApiAuth, getWalletUser)
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		MaximumLimiter,
		timeRestrictionMiddleware,
		[
			check("amount", "Amount is required").isNumeric(),
			check("type", "Type is required").notEmpty(),
			check("user", "User is required").notEmpty(),
		],
		transferFund
	)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		WalletDebitCreditPermission,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		timeRestrictionMiddleware,
		[
			check("amount", "Amount is required").isNumeric(),
			check("type", "Type is required").notEmpty(),
		],
		addWallet
	)
	.patch(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAdminAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		[check("email", "Email is required").isEmail()],
		generateWalletAccount
	);

router
	.route("/manage-card")
	.get(UserAuth, UserNonApiAuth, getCardSaved)
	.delete(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		[query("cardId", "Valid card _id is required").isMongoId()],
		deleteCardSaved
	);

router
	.route("/generate-virtual-account-payvessel")
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		generatePayvesselVirtualAccount
	);

router
	.route("/generate-virtual-account-paymentpoint")
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		generatePaymentPointVirtualAccount
	);

router
	.route("/generate-virtual-account-billstack")
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		generateBillStackVirtualAccount
	);

router
	.route("/generate-virtual-account-palmpay")
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		generatePalmpayVirtualAccount
	);

router
	.route("/generate-virtual-account")
	.get(UserAuthNonNecessary, updateVirtualAccount)
	.post(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		generateVirtualAccount
	)
	.put(
		UserAuth,
		UserActive,
		UserNonApiAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		generateBudpayVirtualAccount
	);

router
	.route("/generate-wallet-reference")
	.get(
		UserAuth,
		UserAuthSouceNecessary,
		UserAuthSouceNecessaryChecker,
		generateTransactionReference
	);

router.route("/manage-webhook").post(WebhookLinkPaystack);

router.route("/manage-webhook-monnify").post(WebhookMonnify);

router.route("/manage-webhook-budpay").post(WebhookBudpay);

router.route("/manage-webhook-flutterwave").post(WebhookFlutterwave);

router.route("/manage-webhook-payvessel").post(WebhookLinkPayvessel);

router.route("/manage-webhook-paymentpoint").post(WebhookLinkPaymentPoint);

router.route("/manage-webhook-palmpay").post(WebhookLinkPalmpay);

router.route("/manage-webhook-billstack").post(WebhookLinkBillStack);

export default router;
