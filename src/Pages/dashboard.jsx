import React, { useContext } from "react";
import Dashboard from "../Component/Dashboard";
import { GlobalState } from "../Data/Context";
import icon1 from "../assets/Group (4).png";
import icon2 from "../assets/Group (3).png";
import icon3 from "../assets/Group (3).png";
import icon4 from "../assets/Group (5).png";
import { productArr } from "../Component/Products";

const MainDashboard = () => {
	const { wallet, numberWithCommas, nairaSignNeutral, notifications } =
		useContext(GlobalState);
	let usersArr = [
		{
			name: "wallet balance",
			number: `${nairaSignNeutral} ${
				wallet?.balance?.available
					? numberWithCommas(Number(wallet?.balance?.available).toFixed(2))
					: 0
			}`,
			color: "linear-gradient(90deg, #DE0DE2 16.14%, #0E102D 101.45%)",
			link: "/wallets",
			type: "amount",
			icon: icon1,
		},
		{
			name: "total Notification",
			number: notifications?.paginate?.total
				? numberWithCommas(notifications?.paginate?.total)
				: 0,
			color: "linear-gradient(90deg, #F45F83 16.14%, #9E1A2A 101.45%)",
			link: "/notifications",
			icon: icon2,
		},
		{
			name: "total products",
			number: productArr?.length,
			color: "linear-gradient(90.18deg, #3199B7 -52.19%, #144468 81.92%)",
			link: "/products",
			icon: icon3,
		},
		{
			name: "total expenses",
			number: `${nairaSignNeutral} ${
				wallet?.wallet_details?.purchase
					? numberWithCommas(
							Number(wallet?.wallet_details?.purchase).toFixed(2)
					  )
					: 0
			}`,
			color: "linear-gradient(90.18deg, #84C7DB -52.19%, #377FB6 81.92%)",
			link: "/transactions",
			icon: icon4,
		},
	];

	return <Dashboard usersArr={usersArr} />;
};

export default MainDashboard;
