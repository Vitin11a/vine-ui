cmake_minimum_required(VERSION 3.16)
project(VineUI VERSION 0.1.1 LANGUAGES CXX)

if(POLICY CMP0135)
    cmake_policy(SET CMP0135 NEW)
endif()

include(GNUInstallDirs)
include(CMakePackageConfigHelpers)

if(NOT TARGET nlohmann_json::nlohmann_json)
    find_package(nlohmann_json 3.12.0 EXACT CONFIG QUIET)
endif()
if(NOT TARGET nlohmann_json::nlohmann_json)
    include(FetchContent)
    set(JSON_Install ON)
    set(JSON_BuildTests OFF)
    FetchContent_Declare(nlohmann_json
        URL https://codeload.github.com/nlohmann/json/tar.gz/65ee68451d8eb2b5f3a30b410476ab83deb3289b
        URL_HASH SHA256=13ef31d691947940a08909f8e0772f1d7d68e5da1678ee812a49c4bb0c996b2f
    )
    FetchContent_MakeAvailable(nlohmann_json)
endif()

add_library(vine_ui_bridge INTERFACE)
add_library(VineUI::bridge ALIAS vine_ui_bridge)
set_target_properties(vine_ui_bridge PROPERTIES EXPORT_NAME bridge)
target_compile_features(vine_ui_bridge INTERFACE cxx_std_17)
target_include_directories(vine_ui_bridge INTERFACE
    $<BUILD_INTERFACE:${CMAKE_CURRENT_SOURCE_DIR}/include>
    $<INSTALL_INTERFACE:${CMAKE_INSTALL_INCLUDEDIR}>
)
target_link_libraries(vine_ui_bridge INTERFACE nlohmann_json::nlohmann_json)

set(vine_ui_package_dir "${CMAKE_INSTALL_LIBDIR}/cmake/VineUI")
configure_package_config_file(cmake/VineUIConfig.cmake.in
    "${CMAKE_CURRENT_BINARY_DIR}/VineUIConfig.cmake"
    INSTALL_DESTINATION "${vine_ui_package_dir}"
)
write_basic_package_version_file("${CMAKE_CURRENT_BINARY_DIR}/VineUIConfigVersion.cmake"
    COMPATIBILITY SameMajorVersion ARCH_INDEPENDENT
)
install(TARGETS vine_ui_bridge EXPORT VineUITargets)
install(DIRECTORY include/ DESTINATION "${CMAKE_INSTALL_INCLUDEDIR}")
install(FILES LICENSE DESTINATION "${CMAKE_INSTALL_DATADIR}/licenses/VineUI")
install(EXPORT VineUITargets NAMESPACE VineUI:: DESTINATION "${vine_ui_package_dir}")
install(FILES "${CMAKE_CURRENT_BINARY_DIR}/VineUIConfig.cmake"
              "${CMAKE_CURRENT_BINARY_DIR}/VineUIConfigVersion.cmake"
        DESTINATION "${vine_ui_package_dir}")

option(VINE_UI_BUILD_TESTS "Build the Vine UI C++ protocol tests" OFF)
if(VINE_UI_BUILD_TESTS)
    enable_testing()
    add_executable(vine_ui_bridge_tests tests/bridge_tests.cpp)
    target_link_libraries(vine_ui_bridge_tests PRIVATE VineUI::bridge)
    if(MSVC)
        target_compile_options(vine_ui_bridge_tests PRIVATE /W4 /permissive- /utf-8)
    else()
        target_compile_options(vine_ui_bridge_tests PRIVATE -Wall -Wextra -Wpedantic)
    endif()
    add_test(NAME vine_ui_bridge_tests COMMAND vine_ui_bridge_tests)
endif()
