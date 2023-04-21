const Card = ({ img, title }) => {
  return (
    <div data-aos="zoom-in-up" data-aos-duration="2000" className="tw-text-center tw-bg-white tw-rounded-lg tw-p-8 tw-shadow-md">
      <img
        src={require(`../../assets/img/${img}`)}
        className="tw-mx-auto tw-h-10"
        alt=""
      />
      <p className="tw-font-bold tw-mt-8">{title}</p>
      <p className="tw-font-light tw-mt-4">
        Lorem ipsum dolor sit amet consectetur. Leo id lobortis vulputate eget
        amet dolor pharetra a.
      </p>
    </div>
  );
};

export default Card;
