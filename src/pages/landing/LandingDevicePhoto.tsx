import { useTranslation } from "react-i18next";
import styles from "./Landing.module.css";

const SENSOR_PHOTO = "/landing/sensor.jpg";

/** Shows a photo of the sensor in a pot, standing on the soil line that the page continues below. */
export default function LandingDevicePhoto() {
  const { t } = useTranslation();

  return (
    <figure className={styles.photoFrame}>
      <img
        className={styles.photo}
        src={SENSOR_PHOTO}
        alt={t("landing.photo.alt")}
        width={1200}
        height={800}
      />
    </figure>
  );
}
