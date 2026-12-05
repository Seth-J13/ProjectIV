export default (sequelize, Sequelize) => {
  const Vehicle = sequelize.define(
    "vehicle",
    {
      vin: {
        type: Sequelize.STRING(17),
        primaryKey: true,
        allowNull: false,
      },
      vehicle_kind: {
        type: Sequelize.ENUM("car", "equipment"),
        allowNull: false,
        defaultValue: "car",
      },
      make: {
        type: Sequelize.STRING(30),
        allowNull: true,
      },
      model: {
        type: Sequelize.STRING(65),
        allowNull: true,
      },
      year: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      purchased_date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      color: {
        type: Sequelize.STRING(20),
        allowNull: true,
      },
      license_plate_num: {
        type: Sequelize.STRING(8),
        allowNull: true,
        unique: "vehicles_license_plate_num_uk",
      },
      tag_exp_month: {
        type: Sequelize.DATEONLY,
        allowNull: true,
      },
      area_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      most_recent_dest_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      available: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
      },
      mileage: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
    },
    {
      tableName: "vehicles",
      timestamps: false,
    }
  );

  return Vehicle;
};
