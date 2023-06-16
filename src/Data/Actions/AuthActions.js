import {
	LOGIN_USER,
	LOGIN_USER_FAIL,
	LOGOUT,
	TOKEN,
	GET_USER,
	GET_USER_LOADING,
	GET_USER_FAIL,
	GET_ERRORS_TEXT,
	REGISTER_USER,
	UPDATE_USER,
	REGISTER_USER_FAIL,
	UPDATE_USER_FAIL,
	UPDATE_PASSWORD,
	UPDATE_PASSWORD_FAIL,
	SET_SUCCESS,
} from "./ActionTypes";
import { SetAuthToken } from "../Config";
import axios from "axios";
import { toast } from "react-toastify";
import { clearErrors, returnErrors } from "../Reducer/ErrorReducer";
import {
	getCablesPackages,
	getCablesTypes,
	getDataBundle,
	getDataToBuy,
	getEducationBundle,
	getEducationToBuy,
	getElectricityBundle,
	getElectricityToBuy,
} from "./DataActions";
import {
	findProviderFunding,
	getBiller,
	getBillerData,
	getBillerFunding,
	getCategory,
	// getChoosenServices,
	getDataTransactionStat,
	getHonourworld,
	getHusmoBalance,
	// getMcd,
	getNetwork,
	// getOgdams,
	getProducts,
	getProviderStat,
	getVtpassBalance,
	// getRingo,
	// getRpiData,
} from "./ProviderAction";
import { getSettings } from "../Reducer/SettingsReducer";
import { getUseCase, manageUpgrade } from "../Reducer/UseCaseReducer";
import {
	converterServices,
	getDataHistory,
	getManualBonusHistory,
	getServicesHistory,
	getWalletHistory,
	getWalletBalance,
	getServicesHistoryPending,
	getReferrals,
} from "./GeneralAction";
import {
	getNotificationsFrom,
	getNotificationsTo,
	getSlider,
	manageFaqs,
	manageManualBanks,
} from "./NotificationAction";
import { getAllUserPrivileges, getUserPrivileges } from "./UserActions";
import { getActivity } from "../Reducer/BizReducer";

// LOGOUT
export const logoutUser = () => async dispatch => {
	dispatch({ type: LOGOUT });
	dispatch(clearErrors());
};

// GET USER INFO
export const loadUser = () => async dispatch => {
	let token = localStorage.getItem(TOKEN);
	if (token) SetAuthToken(token);

	dispatch({ type: GET_USER_LOADING });
	dispatch(clearErrors());
	try {
		let res = await axios.get(`/api/v1/user`);
		if (res?.data?.data?.isAdmin) {
			dispatch({
				type: GET_USER,
				payload: res.data,
			});
			dispatch(getNetwork());
			dispatch(getDataTransactionStat());
			dispatch(getServicesHistoryPending());
			dispatch(getServicesHistory("all"));
			dispatch(getServicesHistory("all", { streamline: "day" }));
			dispatch(getServicesHistory("all", { streamline: "month" }));
			dispatch(getWalletBalance());
			dispatch(getDataHistory());
			dispatch(getDataHistory(null, "all"));
			dispatch(getDataHistory({ streamline: "day" }, "all"));
			dispatch(getDataHistory({ streamline: "month" }, "all"));
			dispatch(getServicesHistory("data"));
			dispatch(getServicesHistory("airtime"));
			dispatch(getServicesHistory("airtime_pin"));
			dispatch(getServicesHistory("electricity"));
			dispatch(getProviderStat({ route: "/manage-transactions" }));
			dispatch(getProviderStat({ route: "/manage-wallet-provider" }));
			// dispatch(getOgdams());
			// dispatch(getChoosenServices());
			dispatch(getHusmoBalance());
			dispatch(getVtpassBalance());
			// dispatch(getRpiData());
			// dispatch(getRingo());
			// dispatch(getMcd());
			dispatch(manageUpgrade());
			dispatch(getSettings());
			dispatch(getUseCase());
			dispatch(getDataBundle());
			dispatch(getElectricityBundle());
			dispatch(getEducationBundle());
			dispatch(getProducts());
			dispatch(getCategory());
			dispatch(getDataToBuy());
			dispatch(getElectricityToBuy());
			dispatch(getEducationToBuy());
			dispatch(getCablesPackages());
			dispatch(getCablesTypes());
			dispatch(getBiller());
			dispatch(getSlider());
			// dispatch(getBillerData("ringo"));
			// dispatch(getBillerData("rpi"));
			// dispatch(getBillerData("chosen"));
			dispatch(getBillerData("husmo"));
			// dispatch(getBillerData("ogdams"));
			// dispatch(getBillerData("smeplug"));
			// dispatch(getBillerData("uzobest"));
			dispatch(getBillerData("vtpass"));
			// dispatch(getServicesHistory("biz"));
			dispatch(getUserPrivileges("user"));
			dispatch(getUserPrivileges("reseller"));
			dispatch(getUserPrivileges("topuser"));
			// dispatch(getUserPrivileges("developer"));
			// dispatch(getUserPrivileges("marketer"));
			// dispatch(getUserPrivileges("accountant"));
			// dispatch(getUserPrivileges("manager"));
			dispatch(getUserPrivileges("superadmin"));
			dispatch(getAllUserPrivileges());
			dispatch(getWalletHistory("wallet"));
			dispatch(getWalletHistory("bonus"));
			dispatch(getWalletHistory("commission"));
			dispatch(getWalletHistory("referral"));
			dispatch(getWalletHistory("commission", { general: "general" }));
			dispatch(converterServices("get", "converter"));
			dispatch(converterServices("get", "banks"));
			dispatch(converterServices("get", "converter-number"));
			dispatch(getActivity());
			dispatch(getReferrals());
			dispatch(getNotificationsFrom());
			dispatch(getNotificationsTo());
			dispatch(manageManualBanks("get"));
			dispatch(manageFaqs("get"));
			dispatch(getManualBonusHistory("manage-bonus"));
			dispatch(getManualBonusHistory("manual-funding"));
			dispatch(findProviderFunding({ provider: "manual" }));
			dispatch(findProviderFunding({ provider: "monnify" }));
			dispatch(findProviderFunding({ provider: "paystack" }));
			dispatch(findProviderFunding({ provider: "flutterwave" }));
			dispatch(getBillerFunding());
			if (process.env.REACT_APP_NAME !== "Honour World") {
				dispatch(getHonourworld());
				dispatch(getBillerData("honourworld"));
			}
		} else {
			dispatch({ type: GET_USER_FAIL });
		}
	} catch (err) {
		if (err) console.log(err.response?.data?.error, { err });
		if (err?.response?.status === 429) toast.error(err?.response?.data);
		dispatch({ type: GET_USER_FAIL });
		dispatch({
			type: GET_ERRORS_TEXT,
			payload: err?.response?.data?.error
				? err?.response?.data?.error?.[0]?.msg
				: err?.response?.data
				? err?.response?.data
				: err?.message,
		});
	}
};

// LOGIN ACTION
export const loginUser = userData => async dispatch => {
	try {
		let res = await axios.post(`/api/v1/user/login`, { ...userData });
		dispatch(clearErrors());

		if (res?.data?.data?.isAdmin) {
			dispatch({
				type: LOGIN_USER,
				payload: res.data,
			});
			dispatch(loadUser());
			toast.success(res.data.msg, { autoClose: 5000 });
		} else {
			dispatch({ type: LOGIN_USER_FAIL });
			dispatch(
				returnErrors({ error: [{ msg: "Unauthorised User", param: "auth" }] })
			);
		}
	} catch (err) {
		if (err?.response?.status === 429 || err?.response?.status === 405)
			toast.error(err?.response?.data ? err?.response?.data : err?.message);
		console.log({ err });
		let error = err.response?.data?.error;
		if (error) {
			dispatch(returnErrors({ error, status: err?.response?.status }));
		}
		dispatch({ type: LOGIN_USER_FAIL });
	}
};

// REGISTER ACTION
export const registerUser = userData => async dispatch => {
	dispatch(clearErrors());
	console.log({ userData });
	try {
		var res = await axios.post("/api/v1/user", { ...userData });

		dispatch({
			type: REGISTER_USER,
			payload: res.data,
		});
		toast.success(res.data.msg, { autoClose: 5000 });
	} catch (err) {
		if (err?.response?.status === 429 || err?.response?.status === 405)
			toast.error(err?.response?.data ? err?.response?.data : err?.message);
		console.log({ err });
		let error = err.response?.data?.error;
		if (error) {
			dispatch(returnErrors({ error, status: err?.response?.status }));
		}
		dispatch({ type: REGISTER_USER_FAIL });
	}
};

export const updatePassword = userData => async dispatch => {
	dispatch(clearErrors());

	try {
		var res = await axios.put(`/api/v1/user/update-password`, { ...userData });

		dispatch({
			type: UPDATE_PASSWORD,
			payload: res.data,
		});
		dispatch({ type: SET_SUCCESS, payload: res?.data?.msg });
	} catch (err) {
		if (err?.response?.status === 429 || err?.response?.status === 405)
			toast.error(err?.response?.data ? err?.response?.data : err?.message);
		console.log({ err });
		let error = err.response?.data?.error;
		if (error) {
			dispatch(returnErrors({ error, status: err?.response?.status }));
		}
		dispatch({ type: UPDATE_PASSWORD_FAIL });
	}
};

export const updateUser = (userData, type) => async dispatch => {
	dispatch(clearErrors());

	try {
		var avatar, res;
		if (type === "profile-image") {
			let media = await imageUpload([userData.logo]);
			avatar = media[0];
			// console.log({ avatar, media, userData });
			res = await axios.put(`/api/v1/user/update-avatar`, {
				...userData,
				avatar,
			});
		} else {
			res = await axios.put(`/api/v1/user`, { ...userData });
		}

		dispatch({
			type: UPDATE_USER,
			payload: res.data,
		});
		dispatch({ type: SET_SUCCESS, payload: res?.data?.msg });
	} catch (err) {
		if (err?.response?.status === 429 || err?.response?.status === 405)
			toast.error(err?.response?.data ? err?.response?.data : err?.message);
		console.log({ err });
		let error = err.response?.data?.error;
		if (error) {
			dispatch(returnErrors({ error, status: err?.response?.status }));
		}
		dispatch({ type: UPDATE_USER_FAIL });
	}
};

export const imageUpload = async images => {
	let imgArr = [];
	for (const item of images) {
		// console.log({ item });
		let post = new FormData();
		post.append(`file`, item);

		let res = await axios.post(`/api/v1/file`, post, {
			headers: {
				"Content-Type": "multipart/form-data",
			},
		});
		const data = await res.data?.data;
		// console.log({ data });
		Array.isArray(data) ? (imgArr = [...imgArr, ...data]) : imgArr.push(data);
	}
	return imgArr;
};
