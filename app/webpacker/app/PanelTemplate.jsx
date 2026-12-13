import React, { useCallback, useEffect, useMemo } from 'react';
import {
  Container,
  Dropdown,
  Grid, Header, Icon, Label, Menu, Segment,
} from 'semantic-ui-react';
import useHash from '../lib/hooks/useHash';
import ConfirmProvider from '../lib/providers/ConfirmProvider';
import PanelPages from '../components/Panel/PanelPages';
import WCAQueryClientProvider from '../lib/providers/WCAQueryClientProvider';
import { nextPanelPageUrl } from '../lib/requests/routes.js.erb';

export default function PanelTemplate({
  panelId,
  heading,
  pages,
  pageNotifications,
  loggedInUserId,
}) {
  const [hash, setHash] = useHash();

  useEffect(() => {
    const selectedSection = PanelPages[hash];
    if (selectedSection?.migrated) {
      window.location.replace(
        `${nextPanelPageUrl(panelId, hash)}${window.location.search}`,
      );
    }
  }, [panelId, hash]);

  const SelectedComponent = useMemo(() => {
    const selectedMenuIndex = pages.findIndex((page) => page === hash);
    if (selectedMenuIndex === -1) {
      setHash(pages[0]);
      return () => null;
    }
    const selectedSection = PanelPages[hash];
    if (selectedSection.migrated) {
      return () => null;
    }
    if (selectedSection.component) {
      return selectedSection.component;
    }
    window.open(selectedSection.link);
    return () => null;
  }, [pages, hash, setHash]);

  const menuOptions = useMemo(() => (pages.map(
    (page) => ({
      id: page,
      notification: pageNotifications?.[page],
      ...PanelPages[page],
    }),
  )), [pages, pageNotifications]);

  const handleSelectPage = useCallback((menuOption) => {
    if (!menuOption) return;
    if (menuOption.migrated) {
      window.location.assign(
        `${nextPanelPageUrl(panelId, menuOption.id)}${window.location.search}`,
      );
    } else if (menuOption.component) {
      setHash(menuOption.id);
    } else {
      window.open(menuOption.link);
    }
  }, [panelId, setHash]);

  return (
    <WCAQueryClientProvider>
      <Container fluid>
        <Header as="h1">{heading}</Header>
        <Grid>
          <Grid.Column only="computer" computer={4}>
            <Menu vertical fluid>
              {menuOptions.map((menuOption) => {
                const isExternalLink = !menuOption.component && !menuOption.migrated;

                return (
                  <Menu.Item
                    key={menuOption.id}
                    name={menuOption.name}
                    active={menuOption.id === hash}
                    onClick={() => handleSelectPage(menuOption)}
                  >
                    {isExternalLink && <Icon name="external alternate" />}
                    {menuOption.notification !== undefined && (
                    <Label color={menuOption.notification === 0 ? 'green' : 'red'}>
                      {menuOption.notification}
                    </Label>
                    )}
                    {menuOption.name}
                  </Menu.Item>
                );
              })}
            </Menu>
          </Grid.Column>

          <Grid.Column stretched computer={12} mobile={16} tablet={16}>
            <Segment>
              <Grid container padded>
                <Grid.Row only="tablet mobile">
                  <Dropdown
                    inline
                    options={menuOptions.map((menuOption) => ({
                      key: menuOption.id,
                      text: menuOption.name,
                      value: menuOption.id,
                      icon: !menuOption.component && !menuOption.migrated && 'external alternate',
                      label: menuOption.notification && ({
                        color: 'red',
                        content: menuOption.notification,
                      }),
                    }))}
                    value={hash}
                    onChange={(_, { value }) => handleSelectPage(
                      menuOptions.find((option) => option.id === value),
                    )}
                  />
                </Grid.Row>
                {/* TODO: Fix the Grid.Row by removing CSS style and using appropriate props from
                        semantic-ui */}
                <Grid.Row style={{ margin: 0 }}>
                  <div style={{ width: '100%' }}>
                    <ConfirmProvider>
                      <SelectedComponent loggedInUserId={loggedInUserId} />
                    </ConfirmProvider>
                  </div>
                </Grid.Row>
              </Grid>
            </Segment>
          </Grid.Column>
        </Grid>
      </Container>
    </WCAQueryClientProvider>
  );
}
