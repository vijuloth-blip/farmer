FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY backend-springboot/pom.xml .
COPY backend-springboot/src ./src
COPY web-app/production.html ./src/main/resources/static/production.html
COPY web-app/css/production.css web-app/css/styles.css ./src/main/resources/static/css/
COPY web-app/js/production.js web-app/js/admin-security.js ./src/main/resources/static/js/
RUN mvn -B -ntp package

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/target/smart-krishi-backend-*.jar app.jar
ENV SPRING_PROFILES_ACTIVE=prod SEED_DEMO_DATA=false
EXPOSE 10000
ENTRYPOINT ["java", "-jar", "app.jar"]
