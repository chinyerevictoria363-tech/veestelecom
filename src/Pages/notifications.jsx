import React, { useState, useContext, useEffect } from "react";
import { Container } from "reactstrap";
import { GlobalState } from "../Data/Context";
import moment from "moment";
import { BiMessageSquareDots, BiTrashAlt } from "react-icons/bi";
import { BsBellFill, BsEye, BsLaptopFill } from "react-icons/bs";
import { HiMail } from "react-icons/hi";
import { useParams, useSearchParams } from "react-router-dom";
import { EmptyComponent, Buttons } from "../Utils";

import user from "../Assets/avatar3.png";
import { toast } from "react-toastify";
import LoadMore, { BottomTab } from "../Components/LoadMore";
import { ModalComponents } from "../Components/DefaultHeader";
import { UserTypeSelect } from "./wallets/give-bonus";
import { MainPaginate, MainRanger } from "../Components/Transactions";

const MainNotification = () => {
	const {
		notifications,
		getNotificationsFrom,
		getNotificationsTo,
		setStateName,
	} = useContext(GlobalState);
	let [stateNotify, setStateNotify] = useState(null),
		[stateNotify2, setStateNotify2] = useState(null),
		[loading, setLoading] = useState(false),
		[active, setActive] = useState(0);

	useEffect(() => {
		setStateName("send notification");
		getNotificationsFrom();
		getNotificationsTo();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	let handleLoadMore = async () => {
		setLoading(true);
		await getNotificationsFrom({
			limit: Number(
				notifications?.notifications_paginate?.nextPage *
					notifications?.notifications_paginate?.limit
			),
		});
		setLoading(false);
	};

	let handleLoadMore2 = async () => {
		setLoading(true);
		await getNotificationsTo({
			limit: Number(
				notifications?.notify_paginate?.nextPage *
					notifications?.notify_paginate?.limit
			),
		});
		setLoading(false);
	};

	useEffect(() => {
		setStateNotify(notifications?.notifications);
	}, [notifications?.notifications]);

	useEffect(() => {
		setStateNotify2(notifications?.notify);
	}, [notifications?.notify]);

	if (!stateNotify || !stateNotify2) return <></>;

	let notifyTab = [
		{
			name: "Outgoing notifications",
		},
		{
			name: "Incoming notifications",
		},
	];

	return (
		<div className="bg-white aboutScreen bg-white">
			<Container className="py-5">
				<NotifyBlock />
				<>
					<div className="btn-group w-100 mt-5">
						{notifyTab.map((item, ind) => (
							<button
								className={`btn w-100 fontReduce ${
									active === ind ? "border-bottom rounded-none" : ""
								}`}
								onClick={() => setActive(ind)}
								key={ind}>
								{item?.name}
							</button>
						))}
					</div>
					{active === 1 ? (
						<>
							<NotificationTwo
								state={stateNotify2}
								paginate={notifications?.notify_paginate}
							/>
							<LoadMore
								next={notifications?.notify_paginate?.next}
								handleLoadMore={handleLoadMore2}
								loading={loading}
							/>
						</>
					) : (
						<>
							<Notification
								state={stateNotify}
								paginate={notifications?.notifications_paginate}
							/>
							<LoadMore
								next={notifications?.notifications_paginate?.next}
								handleLoadMore={handleLoadMore}
								loading={loading}
							/>
						</>
					)}
				</>
			</Container>
		</div>
	);
};

export default MainNotification;

const Notification = ({ state, paginate }) => {
	const { manageNotify, notifications } = useContext(GlobalState);
	let [state2, setState2] = useState(null),
		[isOpen, setIsOpen] = useState(false),
		toggle = () => {
			setIsOpen(!isOpen);
		},
		[stateData, setStateData] = useState({
			title: "",
			message: "",
		}),
		textChange =
			name =>
			({ target: { value } }) => {
				setStateData({ ...stateData, [name]: value });
			},
		[loading, setLoading] = useState(false),
		[submit, setSubmit] = useState(false),
		[isDelete, setDelete] = useState(null),
		handleDelete = async () => {
			setLoading(true);
			await manageNotify(isDelete, isDelete?._id, "delete");
			setLoading(false);
			setSubmit(true);
		};

	useEffect(() => {
		if (submit && notifications?.isDeleted) {
			setDelete(false);
			setSubmit(false);
		}
	}, [submit, notifications?.isDeleted]);

	let [range, setRange] = useState(10);

	const [itemOffset, setItemOffset] = useState(0);
	const endOffset = itemOffset + range;
	if (!state) return;

	const currentItems = state.slice(itemOffset, endOffset);
	const pageCount = Math.ceil(state.length / range);

	const handlePageClick = event => {
		const newOffset = (event.selected * range) % state.length;
		setItemOffset(newOffset);
	};

	return (
		<div className="py-5">
			<MainRanger setRange={setRange} range={range} />
			{/* <SearchComponent /> */}
			<div className="list-group-item-secondary px-2 py-3 row mx-0">
				<span className="text-uppercase col fontReduce d-none d-md-flex">
					s/n
				</span>
				<span className="text-uppercase col text-center fontReduce">type</span>
				<span className="text-uppercase col text-center fontReduce">date</span>
				<span className="text-uppercase col text-center fontReduce">title</span>
				<span className="text-uppercase col textRight text-right fontReduce">
					action
				</span>
			</div>
			{currentItems?.length === 0 ? (
				<EmptyComponent subtitle={"No available data"} />
			) : (
				currentItems?.map((item, i) => (
					<div
						className={`row mx-0 ${(i + 1) % 3 === 0 ? "bg-light" : ""}`}
						key={i}>
						<span className="text-capitalize px-2 py-3 col fontReduce d-md-flex d-none">
							{i + 1}
						</span>

						<span className="px-1 py-3 col text-center text-capitalize fontReduce">
							{item?.type}
						</span>
						<span className="px-1 py-3 col text-center fontReduce">
							{moment(item?.createdAt).format("L")}
						</span>
						<span className="px-1 py-3 col text-center fontReduce">
							{item?.title}
						</span>
						<span className="px-1 py-3 col text-md-right text-center myCursor fontReduce d-flex align-items-center">
							<span
								onClick={() => {
									setIsOpen(true);
									setState2(item);
								}}>
								<BsEye className="me-2" />{" "}
							</span>
							<BiTrashAlt
								size={20}
								onClick={() => {
									setDelete(item);
								}}
								className="text-danger text-danger2 text-capitalize"
							/>
						</span>
					</div>
				))
			)}
			<MainPaginate handlePageClick={handlePageClick} pageCount={pageCount} />
			<BottomTab state={state} paginate={paginate} />
			<MainNotify
				isOpen={isOpen}
				toggle={toggle}
				title={`view ${state2?.title} notification`}
				state={state2}
				textChange={textChange}
				readOnly
			/>
			<ModalComponents
				isOpen={isDelete ? true : false}
				back={() => {
					setDelete(false);
				}}
				success="text-danger text-danger2"
				title={`Delete Notification`}>
				<div className="downH2 d-flex flex-column">
					<div className="mb-3 text-center">
						Do you want to delete this notification?
					</div>
					<Buttons
						title={"delete"}
						css="btn-danger2 text-capitalize py-3 w-50 my-4 mx-auto"
						width={"w-50"}
						style={{ borderRadius: "30px" }}
						loading={loading}
						onClick={handleDelete}
					/>
				</div>
			</ModalComponents>
		</div>
	);
};

export const NotifyBlock = () => {
	const { sendNotification, notifications } = useContext(GlobalState);
	let params = useParams(),
		[getSearch] = useSearchParams();
	let notify = [
		{
			name: "create SMS",
			link: "sms",
			icon: <BiMessageSquareDots color="#009688" size={26} />,
			color: "#009688",
			background:
				"linear-gradient(207.62deg, rgba(0, 150, 136, 0.46) 100.1%, rgba(160, 218, 212, 0.46) 110.54%, rgba(188, 225, 222, 0.46) 117.34%, rgba(138, 207, 200, 0.46) 123.57%, rgba(184, 226, 222, 0.46) 129%)",
		},
		{
			name: "create push",
			link: "push",
			icon: <BsBellFill color="#3989DA" size={26} />,
			color: "#3989DA",
			background:
				"linear-gradient(183.05deg, rgba(54, 145, 235, 0.6) 87.24%, rgba(46, 111, 175, 0.286093) 105.36%, rgba(46, 111, 175, 0) 121.87%)",
		},
		{
			name: "create in-app",
			link: "in-app",
			icon: <BsLaptopFill color="#C11B6A" size={26} />,
			color: "#C11B6A",
			background:
				"linear-gradient(146.55deg, #F05179 83.45%, rgba(240, 81, 121, 0) 152.57%)",
		},
		{
			name: "create email",
			link: "email",
			icon: <HiMail color="#F9850E" size={26} />,
			color: "#F9850E",
			background:
				"linear-gradient(181.08deg, #F8A249 108.6%, rgba(248, 162, 73, 0) 159.31%)",
		},
	];

	let [state, setState] = useState(null),
		[isOpen, setIsOpen] = useState(false),
		[loading, setLoading] = useState(false),
		[submit, setSubmit] = useState(false),
		toggle = () => {
			setIsOpen(!isOpen);
		},
		init = {
			title: "",
			message: "",
			user: "all",
			type: state?.link === "in-app" ? "notification" : state?.link,
			recipients:
				params?.page === "notifications" ? "" : getSearch?.get("user"),
		},
		[stateData, setStateData] = useState(init),
		textChange =
			name =>
			({ target: { value, type, title, checked } }) => {
				setStateData({
					...stateData,
					[name]:
						type === "radio" ? title : type === "checkbox" ? checked : value,
				});
			},
		handleSubmit = async e => {
			e?.preventDefault();
			let data =
				params?.page === "notifications"
					? {
							...stateData,
							type: state?.link === "in-app" ? "notification" : state?.link,
					  }
					: {
							...stateData,
							user: null,
							type: state?.link === "in-app" ? "notification" : state?.link,
					  };

			if (!data?.title || !data?.message)
				return toast.info("Notification title and message is required");
			setLoading(true);
			await sendNotification(data);
			setLoading(false);
			setSubmit(true);
		};

	useEffect(() => {
		if (submit && notifications?.isAdded) {
			setSubmit(false);
			setIsOpen(false);
			setStateData(init);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [submit, notifications?.isAdded]);

	return (
		<div className="row mx-0 g-5">
			{notify?.map((item, i) => (
				<div
					className="col p-2 miniBox eachProduct notifyBox"
					onClick={() => {
						setIsOpen(true);
						setState(item);
					}}
					key={i}>
					<div
						className="rounded h-100 py-3 px-5 myCursor d-flex flex-column"
						style={{
							background: item?.background,
						}}>
						<div className="d-flex align-items-center justify-content-center">
							<div
								className="d-flex align-items-center justify-content-center bg-white rounded-circle"
								style={{
									height: "4rem",
									width: "4rem",
								}}>
								{item?.icon}
							</div>
						</div>
						<h6 className="text-center text-capitalize text2p mt-auto lexendFont fontReduceBig">
							{item?.name}
						</h6>
					</div>
				</div>
			))}
			<MainNotify
				isOpen={isOpen}
				toggle={toggle}
				handleSubmit={handleSubmit}
				title={`Create ${state?.link} notification`}
				state={stateData}
				loading={loading}
				textChange={textChange}>
				{params?.page === "notifications" && (
					<UserTypeSelect
						state={stateData?.user}
						textChange={textChange}
						name="user"
					/>
				)}
			</MainNotify>
		</div>
	);
};

export const DefaultNotification = () => {
	const { notifications, getNotificationsUser } = useContext(GlobalState);
	let [getSearch] = useSearchParams(),
		[state, setState] = useState(null),
		[loading, setLoading] = useState(false);

	let handleLoadMore = async () => {
		setLoading(true);

		await getNotificationsUser({
			user: getSearch?.get("user"),
			limit: Number(
				notifications?.paginate_user?.nextPage *
					notifications?.paginate_user?.limit
			),
		});
		setLoading(false);
	};

	useEffect(() => {
		if (getSearch?.get("user") && notifications?.user_notification)
			setState(notifications?.user_notification);
	}, [getSearch, notifications?.user_notification]);

	useEffect(() => {
		if (getSearch?.get("user"))
			getNotificationsUser({ user: getSearch?.get("user") });

		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [getSearch]);
	// getNotificationsUser;

	return (
		<Container className="py-5">
			<div className="bg-white p-4 rounded mainHeight">
				<NotifyBlock />
				<Notification state={state} paginate={notifications?.paginate_user} />
				<LoadMore
					next={notifications?.paginate_user?.next}
					handleLoadMore={handleLoadMore}
					loading={loading}
				/>
			</div>
		</Container>
	);
};

export const NotificationTwo = ({ state, paginate }) => {
	const { auth, readNotification, manageNotify, notifications } =
		useContext(GlobalState);
	let [state2, setState2] = useState(null),
		[isOpen, setIsOpen] = useState(false),
		toggle = () => {
			setIsOpen(!isOpen);
		},
		[loading, setLoading] = useState(false),
		[submit, setSubmit] = useState(false),
		[isDelete, setDelete] = useState(null),
		handleDelete = async () => {
			setLoading(true);
			await manageNotify(isDelete, isDelete?._id, "delete");
			setLoading(false);
			setSubmit(true);
		};

	useEffect(() => {
		if (submit && notifications?.isDeleted) {
			setDelete(false);
			setSubmit(false);
		}
	}, [submit, notifications?.isDeleted]);

	useEffect(() => {
		if (isOpen && state2) {
			let markasRead = async () => {
				let unread = !state2?.isReadAdmin?.find(
					li => li?._id === auth?.user?._id
				);
				// console.log({ unread });
				if (unread) {
					await readNotification(state2?._id);
				}
			};
			markasRead();
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [state2, isOpen]);

	let [range, setRange] = useState(10);

	const [itemOffset, setItemOffset] = useState(0);
	const endOffset = itemOffset + range;
	if (!state) return;

	const currentItems = state.slice(itemOffset, endOffset);
	const pageCount = Math.ceil(state.length / range);

	const handlePageClick = event => {
		const newOffset = (event.selected * range) % state.length;
		setItemOffset(newOffset);
	};

	return (
		<div className="py-5">
			<MainRanger setRange={setRange} range={range} />
			<div className="list-group-item-secondary px-2 py-3 row mx-0">
				<span className="text-uppercase col fontReduce d-none d-md-flex">
					s/n
				</span>
				<span className="text-uppercase col text-center fontReduce">date</span>
				<span className="text-uppercase col text-center fontReduce">title</span>
				<span className="text-uppercase col text-center fontReduce">user</span>
				<span className="text-uppercase col textRight text-right fontReduce">
					action
				</span>
			</div>
			{currentItems?.length === 0 ? (
				<EmptyComponent subtitle={"No available data"} />
			) : (
				currentItems?.map((item, i) => (
					<div
						className={`row mx-0 ${(i + 1) % 3 === 0 ? "bg-light" : ""}`}
						key={i}>
						<span className="text-capitalize px-2 py-3 col fontReduce d-none d-md-flex">
							{i + 1}
						</span>
						<span className="px-1 py-3 col text-center fontReduce">
							{moment(item?.createdAt).format("DD/MM/YYYY")}
						</span>
						<span className="px-1 py-3 col text-center text-capitalize fontReduce">
							{item?.title}
						</span>
						<span className="px-1 py-3 col text-center text-capitalize fontReduce textTrunc">
							{`${
								item?.admin
									? `${item?.admin?.firstName} ${item?.admin?.lastName}(admin)`
									: `${item?.user?.firstName} ${item?.user?.lastName}`
							}`}
						</span>
						<span className="px-1 py-3 col text-md-right text-center myCursor fontReduce d-flex align-items-center">
							<span
								onClick={() => {
									setIsOpen(true);
									setState2(item);
								}}>
								<BsEye className="me-2" />{" "}
							</span>
							<BiTrashAlt
								size={20}
								onClick={() => {
									setDelete(item);
								}}
								className="text-danger text-danger2 text-capitalize"
							/>
						</span>
					</div>
				))
			)}
			<MainPaginate handlePageClick={handlePageClick} pageCount={pageCount} />
			<BottomTab state={state} paginate={paginate} />
			<ModalComponents
				isOpen={isOpen}
				back={toggle}
				title={`view ${state2?.title} notification`}>
				<div className="d-flex downH2 flex-column">
					<p className="d-grid listGrid">
						<span>Avatar:</span>{" "}
						{state2?.admin ? (
							<img
								src={
									state2?.admin?.avatar?.url ? state2?.admin?.avatar?.url : user
								}
								alt="Admin"
								style={{
									height: "10rem",
									width: "10rem",
									objectFit: "cover",
									objectPosition: "center 15%",
								}}
								className="rounded-circle img-fluid me-auto"
							/>
						) : (
							<img
								src={
									state2?.user?.avatar?.url ? state2?.user?.avatar?.url : user
								}
								alt="User"
								style={{
									height: "10rem",
									width: "10rem",
									objectFit: "cover",
									objectPosition: "center 15%",
								}}
								className="rounded-circle img-fluid me-auto"
							/>
						)}
					</p>
					<p className="d-grid listGrid">
						<span>User:</span>{" "}
						<span className="text-capitalize">
							{`${
								state2?.admin
									? `${state2?.admin?.firstName} ${state2?.admin?.lastName}(admin)`
									: `${state2?.user?.firstName} ${state2?.user?.lastName}`
							}`}
						</span>
					</p>
					<p className="d-grid listGrid">
						<span>Title:</span>{" "}
						<span className="text-capitalize">{state2?.title}</span>
					</p>
					<p className="d-grid listGrid">
						<span>Message:</span> <span className="">{state2?.message}</span>
					</p>
					<p className="d-grid listGrid">
						<span>Date:</span>{" "}
						<span className="">
							{moment(state2?.createdAt).format("DD/MM/YYYY hh:mm A")}
						</span>
					</p>
				</div>
			</ModalComponents>
			<ModalComponents
				isOpen={isDelete ? true : false}
				back={() => {
					setDelete(false);
				}}
				success="text-danger text-danger2"
				title={`Delete Notification`}>
				<div className="downH2 d-flex flex-column">
					<div className="mb-3 text-center">
						Do you want to delete this notification?
					</div>
					<Buttons
						title={"delete"}
						css="btn-danger2 text-capitalize py-3 w-50 my-4 mx-auto"
						width={"w-50"}
						style={{ borderRadius: "30px" }}
						loading={loading}
						onClick={handleDelete}
					/>
				</div>
			</ModalComponents>
		</div>
	);
};

export const MainNotify = ({
	toggle,
	isOpen,
	title,
	children,
	handleSubmit,
	state,
	textChange,
	loading,
	readOnly,
}) => {
	return (
		<ModalComponents
			title={title ? title : "Notification"}
			back={toggle}
			isOpen={isOpen}>
			{children}
			<NotifyForm
				handleSubmit={handleSubmit}
				state={state}
				textChange={textChange}
				loading={loading}
				readOnly={readOnly}
			/>
		</ModalComponents>
	);
};

export const NotifyForm = ({
	handleSubmit,
	state,
	textChange,
	loading,
	readOnly,
}) => {
	return (
		<form>
			<div className="form-floating mb-3">
				<input
					type="text"
					readOnly={readOnly}
					required
					name="Title"
					placeholder="Title"
					className="form-control bg-grey"
					value={state?.title}
					onChange={textChange("title")}
				/>
				<label htmlFor="title">Title</label>
			</div>
			<div className="form-floating mb-3">
				<textarea
					readOnly={readOnly}
					required
					name="Message"
					placeholder="Message"
					className="form-control bg-grey"
					value={state?.message}
					onChange={textChange("message")}
					style={{
						height: "10rem",
						resize: "none",
					}}
				/>
				<label htmlFor="message">Message</label>
			</div>
			{!readOnly && (
				<Buttons
					title={"send"}
					onClick={handleSubmit}
					css="btn btn-primary1 text-capitalize py-3 w-50 d-block mx-auto my-4"
					width={"w-50"}
					loading={loading}
				/>
			)}
		</form>
	);
};
